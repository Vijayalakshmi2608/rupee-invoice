import { useEffect, useState } from 'react';
import qrcode from 'qrcode';
import type { BillPayload } from '../../shared/bill';
import type { Quote } from '../../shared/quote';
import { solanaPayUrl } from '../lib/solana-client';
import { useT } from '../lib/i18n';

/**
 * The QR is the same Solana Pay request the wallet path signs: recipient,
 * quoted amount, devnet mint (for USDC) and the bill's unique reference.
 */
export function SolanaPayQR({
  bill,
  quote,
}: {
  bill: BillPayload;
  quote: Quote;
}) {
  const { t } = useT();
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setSrc(null);
    setFailed(false);

    const url = solanaPayUrl(bill, quote).toString();
    qrcode
      .toDataURL(url, {
        width: 320,
        margin: 1,
        errorCorrectionLevel: 'M',
        color: { dark: '#14231D', light: '#FFFFFF' },
      })
      .then((dataUrl) => {
        if (!cancelled) setSrc(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [bill, quote]);

  if (failed) {
    return (
      <p role="alert" className="text-[12.5px] text-danger">
        {t('qr.failed')}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="grid size-[180px] place-items-center rounded-xl border border-line bg-white p-2">
        {src ? (
          <img
            src={src}
            width={164}
            height={164}
            alt={t('qr.alt', {
              amount: quote.tokenAmount,
              token: quote.token,
              number: bill.number,
            })}
            className="size-[164px]"
          />
        ) : (
          <span className="text-[11px] text-muted" role="status">
            {t('qr.drawing')}
          </span>
        )}
      </div>
      <p className="max-w-[220px] text-[11px] leading-relaxed text-muted">
        {t('qr.caption', {
          amount: quote.tokenAmount,
          token: quote.token,
        })}
      </p>
    </div>
  );
}
