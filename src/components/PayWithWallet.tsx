import { useEffect, useRef, useState } from 'react';
import { useConnectedWallet } from '@solana/kit-plugin-wallet/react';
import type { BillPayload } from '../../shared/bill';
import type { Quote } from '../../shared/quote';
import { fetchPaymentStatus, ApiError } from '../lib/api';
import type { PaymentStatus } from '../lib/api';
import { payBillWithWallet, walletClient } from '../lib/solana-client';
import { useT } from '../lib/i18n';
import { useBills } from '../lib/store';
import { Button } from './ui';
import { CheckIcon, ExternalLinkIcon } from './Icons';

type Phase = 'idle' | 'signing' | 'checking' | 'confirmed' | 'error';

const POLL_INTERVAL_MS = 4_000;
const POLL_ATTEMPTS = 15;

function friendlyWalletError(error: unknown, t: ReturnType<typeof useT>['t']): string {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  if (message.includes('user rejected') || message.includes('declined') || message.includes('denied')) {
    return t('payWallet.signatureDeclined');
  }
  if (message.includes('insufficient') || message.includes('lamports')) {
    return t('payWallet.insufficientFunds');
  }
  if (message.includes('network') || message.includes('chain') || message.includes('devnet')) {
    return t('payWallet.wrongNetwork');
  }
  if (message.includes('rpc') || message.includes('fetch') || message.includes('timeout') || message.includes('blockhash')) {
    return t('payWallet.rpcUnavailable');
  }
  return t('payWallet.walletFailed');
}

/**
 * Pay by signing a transfer in the connected wallet, then hand the result to the
 * server: the page never decides that the bill is paid, it only reports what
 * /api/payments says.
 */
export function PayWithWallet({
  bill,
  billToken,
  quote,
  quoteToken,
  expired,
  onVerified,
}: {
  bill: BillPayload;
  billToken: string;
  quote: Quote;
  quoteToken: string | null;
  expired: boolean;
  onVerified: (status: PaymentStatus) => void;
}) {
  const { t } = useT();
  const connected = useConnectedWallet(walletClient);
  const { applyServerPayment } = useBills();
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  const [result, setResult] = useState<PaymentStatus | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
    };
  }, []);

  async function checkPayment(quoteForCheck: string) {
    for (let attempt = 0; attempt < POLL_ATTEMPTS; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
      if (cancelled.current) return;

      const status = await fetchPaymentStatus(billToken, quoteForCheck);
      if (cancelled.current) return;

      if (status.status !== 'unpaid') {
        setResult(status);
        setPhase(
          status.status === 'paid'
            ? 'confirmed'
            : status.status === 'exception'
              ? 'error'
              : 'checking',
        );
        setMessage(status.exception?.detail ?? null);
        void applyServerPayment(bill.id, status);
        onVerified(status);
        return;
      }
    }
    setPhase('idle');
    setMessage(t('payWallet.noPaymentYet'));
  }

  async function handlePay() {
    if (!connected?.signer) {
      setPhase('error');
      setMessage(t('payWallet.connectFirst'));
      return;
    }
    if (!quoteToken) {
      setPhase('error');
      setMessage(t('payWallet.needQuote'));
      return;
    }
    if (expired) {
      setPhase('error');
      setMessage(t('payWallet.quoteExpired'));
      return;
    }

    setPhase('signing');
    setMessage(null);
    setResult(null);

    try {
      const sentSignature = await payBillWithWallet({
        bill,
        quote,
        signer: connected.signer,
      });
      setSignature(sentSignature);
      setPhase('checking');
      await checkPayment(quoteToken);
    } catch (error) {
      setPhase('error');
      setMessage(
        error instanceof ApiError
          ? error.message
          : friendlyWalletError(error, t),
      );
    }
  }

  async function handleRecheck() {
    if (!quoteToken) return;
    setPhase('checking');
    setMessage(null);
    try {
      await checkPayment(quoteToken);
    } catch (error) {
      setPhase('error');
      setMessage(
        error instanceof ApiError ? error.message : t('payWallet.checkFailed'),
      );
    }
  }

  const busy = phase === 'signing' || phase === 'checking';

  return (
    <div className="space-y-3">
      <Button
        fullWidth
        onClick={() => void handlePay()}
        disabled={busy || expired || !connected?.signer || !quoteToken}
      >
        {phase === 'signing'
          ? t('payWallet.signing')
          : phase === 'checking'
            ? t('payWallet.waiting')
            : t('payWallet.pay', {
                amount: quote.tokenAmount,
                token: quote.token,
              })}
      </Button>

      {!connected ? (
        <p className="text-center text-[12px] text-muted">
          {t('payWallet.connectHint')}
        </p>
      ) : (
        <p className="text-center text-[12px] text-muted">
          {t('payWallet.signHint')}
        </p>
      )}

      {phase === 'checking' ? (
        <p role="status" className="flex items-center justify-center gap-1.5 text-[12.5px] text-muted">
          {t('payWallet.checking')}
        </p>
      ) : null}

      {message ? (
        <p
          role={phase === 'error' ? 'alert' : 'status'}
          className={`text-[12.5px] leading-relaxed ${
            phase === 'error' ? 'text-danger' : 'text-muted'
          }`}
        >
          {message}
        </p>
      ) : null}

      {signature ? (
        <a
          href={`https://explorer.solana.com/tx/${signature}?cluster=devnet`}
          target="_blank"
          rel="noreferrer noopener"
          className="flex items-center gap-1.5 text-[12px] text-primary underline decoration-primary/30 underline-offset-4"
        >
          {t('payWallet.viewTx')}
          <ExternalLinkIcon className="size-3" />
        </a>
      ) : null}

      {phase !== 'idle' && phase !== 'confirmed' ? (
        <Button
          variant="secondary"
          fullWidth
          disabled={busy}
          onClick={() => void handleRecheck()}
        >
          {t('payWallet.checkAgain')}
        </Button>
      ) : null}

      {result?.status === 'paid' ? (
        <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-primary">
          <CheckIcon className="size-4" />
          {t('payWallet.verified')}
        </p>
      ) : null}
    </div>
  );
}
