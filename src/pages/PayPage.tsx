import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { BillPayload } from '../../shared/bill';
import type { Quote } from '../../shared/quote';
import { BillPaper } from '../components/BillPaper';
import { CheckIcon, ExternalLinkIcon, LockIcon } from '../components/Icons';
import { ClientShell } from '../components/Layout';
import { PayWithWallet } from '../components/PayWithWallet';
import { QuoteCard } from '../components/QuoteCard';
import type { QuoteSnapshot } from '../components/QuoteCard';
import { SolanaPayQR } from '../components/SolanaPayQR';
import { WalletConnect, WalletProvider } from '../components/WalletConnect';
import {
  Attribution,
  Banner,
  Button,
  ButtonLink,
  Card,
  Skeleton,
} from '../components/ui';
import { ApiError, fetchBillByToken, fetchPaymentStatus } from '../lib/api';
import type { PaymentStatus } from '../lib/api';
import { billFromPayload, demoBills } from '../lib/bills';
import type { Bill, KeptQuote } from '../lib/bills';
import { readKeptQuote, writeKeptQuote } from '../lib/db';
import { formatINR } from '../lib/money';
import { useT } from '../lib/i18n';
import { useBills } from '../lib/store';

function DevnetHelp() {
  const { t } = useT();
  return (
    <Card className="mt-4 border-[#bcdccf] bg-primary-soft p-4">
      <h2 className="font-[family-name:var(--font-display)] text-[15px] font-bold text-primary-dark">
        {t('pay.devnetHelpTitle')}
      </h2>
      <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-[12.5px] leading-relaxed text-ink">
        <li>{t('pay.devnetHelpInstall')}</li>
        <li>{t('pay.devnetHelpNetwork')}</li>
        <li>
          {t('pay.devnetHelpFaucet')}{' '}
          <a
            href="https://faucet.solana.com"
            target="_blank"
            rel="noreferrer noopener"
            className="font-semibold text-primary-dark underline underline-offset-2"
          >
            faucet.solana.com
          </a>
        </li>
        <li>{t('pay.devnetHelpPay')}</li>
      </ol>
    </Card>
  );
}

function SamplePayView({ bill }: { bill: Bill }) {
  const { t } = useT();
  const [snapshot, setSnapshot] = useState<QuoteSnapshot | null>(null);
  const onQuote = useCallback((next: QuoteSnapshot) => setSnapshot(next), []);

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <Banner tone="warning" title={t('pay.testBannerTitle')}>
        {t('pay.testBannerBody')}
      </Banner>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h1 className="font-[family-name:var(--font-display)] text-[21px] leading-tight font-bold text-ink">
          {t('pay.sampleTitle')}
        </h1>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-[#fdfcf8] px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-muted uppercase">
          {t('pay.samplePill')}
        </span>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">{t('pay.sampleNote')}</p>

      <BillPaper bill={bill} sample className="mt-3" />

      <DevnetHelp />

      <QuoteCard
        paise={bill.totalPaise}
        billRef={bill.reference}
        onQuote={onQuote}
        className="mt-4"
      />

      <Banner tone="quiet" className="mt-4" title={t('pay.sampleCannotPayTitle')}>
        {t('pay.sampleCannotPayBody')}
      </Banner>

      {snapshot?.quote ? (
        <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
          <LockIcon className="size-3.5" />
          {t('pay.linkedRef', { ref: bill.reference.slice(0, 8) })}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <ButtonLink to="/dashboard" variant="secondary">
          {t('pay.backDashboard')}
        </ButtonLink>
        <Link
          to="/new"
          className="text-[13px] font-semibold text-primary underline decoration-primary/30 underline-offset-4"
        >
          {t('pay.createPayable')}
        </Link>
      </div>

      <p className="mt-4 text-[11.5px] text-muted">{t('safety.notAdvice')}</p>
    </div>
  );
}

function BillLinkProblem({
  error,
  onRetry,
}: {
  error: ApiError;
  onRetry: () => void;
}) {
  const { t } = useT();
  const title =
    error.code === 'invalid_signature'
      ? t('pay.linkInvalidTitle')
      : error.code === 'signing_not_configured'
        ? t('pay.signingTitle')
        : error.code === 'network'
          ? t('pay.networkTitle')
          : t('pay.openErrorTitle');

  const body =
    error.code === 'invalid_signature'
      ? t('pay.linkInvalidBody')
      : error.code === 'signing_not_configured'
        ? t('pay.signingBody')
        : error.message;

  return (
    <Card className="p-5">
      <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
        {t('pay.pageEyebrow')}
      </p>
      <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[26px] leading-tight font-bold text-ink">
        {title}
      </h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{body}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onRetry}>
          {t('common.tryAgain')}
        </Button>
        <ButtonLink to="/" variant="ghost">
          {t('pay.whatIsTitle')}
        </ButtonLink>
      </div>
    </Card>
  );
}

function ConfirmedPayment({ status }: { status: PaymentStatus }) {
  const { t, locale } = useT();
  const payment = status.payment;
  if (!payment) return null;

  return (
    <Card className="mt-4 border-[#bcdccf] bg-primary-soft p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-white">
          <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true" fill="none">
            <path
              className="tick-path"
              d="M5 13l4 4L19 7"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-[18px] font-bold text-primary-dark">
            {t('pay.confirmedTitle')}
          </h2>
          <p className="num mt-1 text-[14px] text-ink">
            {payment.tokenAmount} {payment.token}
            {status.quote
              ? ` · 1 ${payment.token} = ${formatINR(
                  Math.round(status.quote.inrPerToken * 100),
                )}`
              : ''}
          </p>
          {status.quote ? (
            <p className="mt-0.5 text-[12.5px] text-muted">
              {t('pay.quotedAt', {
                date: new Date(status.quote.quotedAt).toLocaleString(locale, {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              })}
            </p>
          ) : null}
        </div>
      </div>

      <a
        href={payment.explorerUrl}
        target="_blank"
        rel="noreferrer noopener"
        className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-primary-dark underline decoration-primary/30 underline-offset-4"
      >
        {t('pay.explorerLink')}
        <ExternalLinkIcon className="size-3.5" />
      </a>

      <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-primary-dark/80">
        <CheckIcon className="size-3.5" />
        {t('pay.verifiedNote')}
      </p>
    </Card>
  );
}

function SignedBillView({ token }: { token: string }) {
  const { t } = useT();
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bill, setBill] = useState<BillPayload | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [nonce, setNonce] = useState(0);
  const [snapshot, setSnapshot] = useState<QuoteSnapshot>({
    quote: null,
    quoteToken: null,
    expired: false,
    signing: 'ok',
  });
  const [verified, setVerified] = useState<PaymentStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [kept, setKept] = useState<KeptQuote | null>(null);
  const [quoteReady, setQuoteReady] = useState(false);
  const { applyServerPayment } = useBills();

  const onQuote = useCallback((next: QuoteSnapshot) => setSnapshot(next), []);
  const onVerified = useCallback((status: PaymentStatus) => setVerified(status), []);

  useEffect(() => {
    const controller = new AbortController();
    setState('loading');
    setError(null);

    fetchBillByToken(token, controller.signal)
      .then((payload) => {
        if (controller.signal.aborted) return;
        setBill(payload);
        setState('ready');
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(
          caught instanceof ApiError
            ? caught
            : new ApiError('upstream_error', 'The bill could not be opened.', 0),
        );
        setState('error');
      });

    return () => controller.abort();
  }, [token, nonce]);

  // Reuse the signed quote this bill was presented at, if this browser kept
  // one. Hydrating before the quote card renders stops a fresh rate from
  // replacing the figures an earlier payment was checked against.
  useEffect(() => {
    if (!bill) return;
    let cancelled = false;
    setQuoteReady(false);
    readKeptQuote(bill.ref)
      .then((stored) => {
        if (cancelled) return;
        setKept(stored && stored.quote.paise === bill.paise ? stored : null);
      })
      .catch(() => {
        if (!cancelled) setKept(null);
      })
      .finally(() => {
        if (!cancelled) setQuoteReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [bill]);

  const rememberQuote = useCallback(
    (presented: { quote: Quote; quoteToken: string }) => {
      if (!bill || kept?.settledAt) return;
      const next: KeptQuote = {
        ref: bill.ref,
        quote: presented.quote,
        quoteToken: presented.quoteToken,
        keptAt: new Date().toISOString(),
        settledAt: null,
      };
      setKept(next);
      void writeKeptQuote(next).catch(() => {
        // Storage can be blocked; the quote still stays for this visit.
      });
    },
    [bill, kept],
  );

  // A payment that was found once is final: keep the quote it was checked
  // against and never offer a new rate for it again.
  useEffect(() => {
    if (!bill || !verified) return;
    if (verified.status !== 'paid' && verified.status !== 'exception') return;
    if (kept?.settledAt) return;
    const source =
      kept ??
      (snapshot.quote && snapshot.quoteToken
        ? { quote: snapshot.quote, quoteToken: snapshot.quoteToken }
        : null);
    if (!source) return;
    const settled: KeptQuote = {
      ref: bill.ref,
      quote: source.quote,
      quoteToken: source.quoteToken,
      keptAt: kept?.keptAt ?? new Date().toISOString(),
      settledAt: new Date().toISOString(),
    };
    setKept(settled);
    void writeKeptQuote(settled).catch(() => {
      // The in-memory quote still protects this visit.
    });
  }, [bill, verified, kept, snapshot.quote, snapshot.quoteToken]);

  // Anyone holding the link can ask the server to check devnet, no wallet needed.
  async function checkDevnet() {
    // Always check against the quote that was presented, never a newer rate.
    const quoteForCheck = kept?.quoteToken ?? snapshot.quoteToken;
    if (!bill || !quoteForCheck) return;
    setChecking(true);
    setCheckError(null);
    try {
      const status = await fetchPaymentStatus(token, quoteForCheck);
      setVerified(status);
      void applyServerPayment(bill.id, status);
    } catch (caught) {
      setCheckError(
        caught instanceof ApiError ? caught.message : t('payWallet.checkFailed'),
      );
    } finally {
      setChecking(false);
    }
  }

  if (state === 'loading') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]" aria-busy="true">
        <Banner tone="warning" title={t('pay.testBannerTitle')}>
          {t('pay.testBannerBody')}
        </Banner>
        <Card className="mt-4 p-5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="mt-3 h-8 w-56" />
          <Skeleton className="mt-4 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-2/3" />
        </Card>
      </div>
    );
  }

  if (state === 'error' || !bill) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <Banner tone="warning" title={t('pay.testBannerTitle')}>
          {t('pay.testBannerBody')}
        </Banner>
        <div className="mt-4">
          {error ? (
            <BillLinkProblem error={error} onRetry={() => setNonce((n) => n + 1)} />
          ) : null}
        </div>
      </div>
    );
  }

  const viewBill = billFromPayload(bill);
  const paymentQuote = kept?.quote ?? snapshot.quote;
  const paymentQuoteToken = kept?.quoteToken ?? snapshot.quoteToken;
  const quoteLocked =
    kept?.settledAt != null ||
    verified?.status === 'paid' ||
    verified?.status === 'exception';

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
      <Banner tone="warning" title={t('pay.testBannerTitle')}>
        {t('pay.testBannerBody')}
      </Banner>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h1 className="font-[family-name:var(--font-display)] text-[21px] leading-tight font-bold text-ink">
          {t('pay.payTitle')}
        </h1>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bcdccf] bg-primary-soft px-2.5 py-1 text-[10.5px] font-semibold tracking-wide text-primary-dark uppercase">
          <LockIcon className="size-3" />
          {t('pay.signedPill')}
        </span>
      </div>
      <p className="mt-1 text-[12.5px] text-muted">
        {t('pay.billFrom', { number: bill.number })}
      </p>

      <BillPaper bill={viewBill} className="mt-3" />

      <DevnetHelp />

      {quoteReady ? (
        <QuoteCard
          paise={bill.paise}
          billRef={bill.ref}
          billToken={token}
          presented={kept}
          locked={quoteLocked}
          onPresented={rememberQuote}
          onQuote={onQuote}
          className="mt-4"
        />
      ) : (
        <Card className="mt-4 p-5" aria-busy="true">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-9 w-44" />
          <Skeleton className="mt-3 h-3 w-56" />
        </Card>
      )}

      {verified?.status === 'paid' ? <ConfirmedPayment status={verified} /> : null}

      {verified?.status === 'exception' && verified.exception ? (
        <Banner
          tone="danger"
          className="mt-4"
          title={t('pay.exceptionTitle')}
        >
          {verified.exception.detail}
        </Banner>
      ) : null}

      {verified?.status === 'overdue' ? (
        <Banner tone="warning" className="mt-4" title={t('pay.overdueTitle')}>
          {t('pay.overdueBody')}
        </Banner>
      ) : null}

      <Card className="mt-4 p-5">
        <h2 className="font-[family-name:var(--font-display)] text-[15px] font-bold text-ink">
          {t('pay.payFromWallet')}
        </h2>
        <div className="mt-3">
          <WalletConnect />
        </div>

        {paymentQuote ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start">
            <PayWithWallet
              bill={bill}
              billToken={token}
              quote={paymentQuote}
              quoteToken={paymentQuoteToken}
              expired={snapshot.expired}
              onVerified={onVerified}
            />
            <SolanaPayQR bill={bill} quote={paymentQuote} />
          </div>
        ) : (
          <p className="mt-3 text-[12.5px] text-muted">
            {t('pay.quotePending')}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/70 pt-3">
          <Button
            variant="secondary"
            className="min-h-10 px-3 text-[12.5px]"
            disabled={checking || !paymentQuoteToken}
            onClick={() => void checkDevnet()}
          >
            {checking ? t('pay.checking') : t('pay.checkDevnet')}
          </Button>
          {checkError ? (
            <span role="alert" className="text-[11.5px] text-danger">
              {checkError}
            </span>
          ) : null}
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-muted">
          <LockIcon className="size-3.5" />
          {t('pay.lockNote')}
        </p>
      </Card>

      <p className="mt-4 flex items-center justify-between gap-3 text-[11.5px] text-muted">
        <span>{t('safety.notAdvice')}</span>
        <Attribution />
      </p>
    </div>
  );
}

export function PayPage() {
  const { token } = useParams<{ token: string }>();
  const sample = useMemo(
    () => demoBills().find((bill) => bill.id === token) ?? null,
    [token],
  );

  return (
    <ClientShell>
      {sample ? (
        <SamplePayView bill={sample} />
      ) : (
        <WalletProvider>
          <SignedBillView token={token ?? ''} />
        </WalletProvider>
      )}
    </ClientShell>
  );
}
