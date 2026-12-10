import { useParams } from 'react-router-dom';
import { BillPaper } from '../components/BillPaper';
import {
  CheckIcon,
  ExternalLinkIcon,
  ReceiptIcon,
  ShieldAlertIcon,
} from '../components/Icons';
import { ClientShell } from '../components/Layout';
import {
  Attribution,
  Banner,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Skeleton,
} from '../components/ui';
import type { Bill, VerifiedPayment } from '../lib/bills';
import { verifiedPayment } from '../lib/bills';
import { bufferedPaise } from '../../shared/bill';
import { ValueSincePaid } from '../components/ValueSincePaid';
import { useT } from '../lib/i18n';
import { formatBpsPercent, formatINR } from '../lib/money';
import { useBills } from '../lib/store';

function timestamp(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function amount(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—';
  return formatINR(Math.round(value * 100));
}

function PaymentDetails({
  bill,
  payment,
  locale,
}: {
  bill: Bill;
  payment: VerifiedPayment;
  locale: string;
}) {
  const { t } = useT();
  return (
    <Card className="mt-4 p-5 print:border-0 print:shadow-none">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
            {t('receipt.paymentEyebrow')}
          </p>
          <h2 className="mt-1 font-[family-name:var(--font-display)] text-[18px] font-bold text-ink">
            {payment.tokenAmount} {payment.token}
          </h2>
          <p className="mt-0.5 text-[12.5px] text-muted">
            {t('receipt.forBill', { amount: formatINR(bill.totalPaise) })}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bcdccf] bg-primary-soft px-2.5 py-1 text-[11px] font-semibold text-primary-dark">
          <CheckIcon className="size-3.5" />
          {t('receipt.paid')}
        </span>
      </div>

      {bill.bufferBps > 0 ? (
        <div className="mt-3 rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-2.5 text-[12.5px] print:bg-white">
          <p className="flex items-baseline justify-between gap-2 text-muted">
            <span>{t('pay.billAmount')}</span>
            <span className="num text-ink">{formatINR(bill.totalPaise)}</span>
          </p>
          <p className="mt-0.5 flex items-baseline justify-between gap-2 text-muted">
            <span>
              {t('receipt.bufferLine', {
                percent: formatBpsPercent(bill.bufferBps),
              })}
            </span>
            <span className="num text-ink">
              {formatINR(bufferedPaise(bill.totalPaise, bill.bufferBps) - bill.totalPaise)}
            </span>
          </p>
          <p className="mt-1 flex items-baseline justify-between gap-2 border-t border-line/70 pt-1 font-semibold text-ink">
            <span>{t('receipt.quotedTotal')}</span>
            <span className="num">
              {formatINR(bufferedPaise(bill.totalPaise, bill.bufferBps))}
            </span>
          </p>
        </div>
      ) : null}

      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3 print:bg-white">
          <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
            {t('receipt.rateUsed')}
          </dt>
          <dd className="num mt-0.5 text-[14px] font-semibold text-ink">
            {payment.inrPerToken > 0
              ? `1 ${payment.token} = ${amount(payment.inrPerToken)}`
              : t('receipt.rateMissing')}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3 print:bg-white">
          <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
            {t('receipt.rateTaken')}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold text-ink">
            {timestamp(payment.quotedAt, locale)}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3 print:bg-white">
          <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
            {t('receipt.confirmed')}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold text-ink">
            {timestamp(payment.paidAt, locale)}
          </dd>
        </div>
        <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3 print:bg-white">
          <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
            {t('receipt.verified')}
          </dt>
          <dd className="mt-0.5 text-[13px] font-semibold text-ink">
            {payment.verifiedAt
              ? timestamp(payment.verifiedAt, locale)
              : t('receipt.onDevnet')}
          </dd>
        </div>
      </dl>

      <div className="mt-3">
        <ValueSincePaid
          paidPaise={bufferedPaise(bill.totalPaise, bill.bufferBps)}
          tokenAmount={payment.tokenAmount}
          token={payment.token}
        />
      </div>

      <div className="mt-4 border-t border-line/70 pt-3">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
          {t('receipt.transaction')}
        </p>
        <p className="num mt-1 font-mono text-[11.5px] break-all text-ink">
          {payment.signature}
        </p>
        <a
          href={
            payment.explorerUrl ??
            `https://explorer.solana.com/tx/${encodeURIComponent(payment.signature)}?cluster=devnet`
          }
          target="_blank"
          rel="noreferrer noopener"
          className="no-print mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-primary underline decoration-primary/30 underline-offset-4"
        >
          {t('receipt.openTx')}
          <ExternalLinkIcon className="size-3" />
        </a>
      </div>

      <p className="mt-3 flex items-start gap-1.5 border-t border-line/70 pt-3 text-[11.5px] leading-relaxed text-muted">
        <CheckIcon className="mt-0.5 size-3.5 shrink-0 text-primary" />
        {t('receipt.verifiedNote')}
      </p>
    </Card>
  );
}

function NoReceipt({ bill }: { bill: Bill | null }) {
  const { t } = useT();
  return (
    <Card className="mt-4 p-5">
      <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">
        {t('receipt.eyebrow')}
      </p>
      <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-[26px] leading-tight font-bold text-ink">
        {t('receipt.noTitle')}
      </h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-muted">
        {t('receipt.noBody')}
      </p>
      {bill ? (
        <>
          <p className="num mt-3 truncate rounded-lg bg-[#f7f3ea] px-3 py-2 text-[12px] text-muted">
            {t('receipt.billLine', {
              number: bill.number,
              amount: formatINR(bill.totalPaise),
            })}
          </p>
          {bill.exception ? (
            <p className="mt-2 flex items-start gap-1.5 text-[13px] leading-relaxed text-danger">
              <ShieldAlertIcon className="mt-0.5 size-4 shrink-0" />
              {bill.exception.detail}
            </p>
          ) : (
            <p className="mt-2 text-[13px] leading-relaxed text-muted">
              {t('receipt.notVerifiedYet')}
            </p>
          )}
        </>
      ) : null}
    </Card>
  );
}

export function ReceiptPage() {
  const { t, locale } = useT();
  const { id } = useParams<{ id: string }>();
  const { bills, storage } = useBills();
  const bill = id ? (bills.find((entry) => entry.id === id) ?? null) : null;
  const payment = bill ? verifiedPayment(bill) : null;

  return (
    <ClientShell>
      <div className="mx-auto max-w-2xl px-4 py-6 print:max-w-none print:px-0">
        <Banner tone="warning" className="no-print" title={t('safety.testNetwork')}>
          {t('receipt.testBanner')}
        </Banner>

        {storage === 'loading' ? (
          <Card className="mt-4 p-5" aria-busy="true">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-3 h-8 w-56" />
            <Skeleton className="mt-4 h-3 w-full" />
          </Card>
        ) : payment && bill ? (
          <div className="mt-4 print:mt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
                  {t('receipt.eyebrow')}
                </p>
                <h1 className="mt-1 font-[family-name:var(--font-display)] text-[24px] leading-tight font-bold text-ink">
                  {t('receipt.paidTitle', { number: bill.number })}
                </h1>
                <p className="mt-1 text-[12.5px] text-muted">
                  {bill.clientName} · {formatINR(bill.totalPaise)}
                </p>
              </div>
              <Button
                variant="secondary"
                className="no-print min-h-10 px-3 text-[12.5px]"
                onClick={() => window.print()}
              >
                <ReceiptIcon className="size-4" />
                {t('common.print')}
              </Button>
            </div>

            <BillPaper bill={bill} className="mt-3" />
            <PaymentDetails bill={bill} payment={payment} locale={locale} />
          </div>
        ) : bill ? (
          <div className="mt-4">
            <NoReceipt bill={bill} />
          </div>
        ) : storage === 'ready' ? (
          <div className="no-print mt-4">
            <EmptyState
              icon={<ReceiptIcon className="size-5" />}
              title={t('receipt.deviceLocalTitle')}
              action={
                <ButtonLink to="/dashboard" variant="secondary">
                  {t('receipt.openDashboard')}
                </ButtonLink>
              }
            >
              {t('receipt.deviceLocalBody')}
            </EmptyState>
          </div>
        ) : (
          <div className="mt-4">
            <NoReceipt bill={null} />
          </div>
        )}

        <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3">
          <ButtonLink to="/dashboard" variant="secondary">
            {t('pay.backDashboard')}
          </ButtonLink>
          <Attribution />
        </div>

      </div>
    </ClientShell>
  );
}
