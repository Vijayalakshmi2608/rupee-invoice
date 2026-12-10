import type { Bill } from '../lib/bills';
import { billTotalPaise } from '../lib/bills';
import { useT } from '../lib/i18n';
import { formatDate, formatINR, formatRupeesPlain } from '../lib/money';
import { BrandMark } from './Layout';

/**
 * The bill as paper: used on the landing page (sample) and while drafting.
 * Amounts come from real bill data, never invented at render time.
 */
export function BillPaper({
  bill,
  sample = false,
  className = '',
}: {
  bill: Bill;
  sample?: boolean;
  className?: string;
}) {
  const { t } = useT();
  const total = billTotalPaise(bill);
  return (
    <article
      className={`overflow-hidden rounded-[12px] border border-line bg-card shadow-lift ${className}`}
    >
      <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <div>
            <p className="font-[family-name:var(--font-display)] text-[13px] font-bold text-ink">
              {t('billing.invoice')}
            </p>
            <p className="num text-[11px] text-muted">{bill.number}</p>
          </div>
        </div>
        <div className="text-right">
          {sample ? (
            <span className="inline-flex items-center rounded-full border border-line bg-[#fdfcf8] px-2.5 py-1 text-[10px] font-semibold tracking-wide text-muted uppercase">
              {t('billing.sampleBill')}
            </span>
          ) : null}
          <p className="mt-1.5 text-[11px] text-muted">
            {t('billing.due', { date: formatDate(bill.dueDate) })}
          </p>
        </div>
      </div>

      <div className="px-5 pt-4 sm:px-6">
        <p className="text-[10px] font-semibold tracking-[0.16em] text-muted uppercase">
          {t('billing.billedTo')}
        </p>
        <p className="mt-1 text-[15px] font-semibold text-ink">{bill.clientName}</p>
        {bill.clientNote ? (
          <p className="mt-0.5 text-[12.5px] text-muted">{bill.clientNote}</p>
        ) : null}
      </div>

      <div className="px-5 pt-4 sm:px-6">
        <ul className="divide-y divide-line/70 border-y border-line/70">
          {bill.items.map((item) => (
            <li key={item.id} className="flex items-baseline justify-between gap-3 py-2">
              <div className="min-w-0">
                <p className="truncate text-[13px] text-ink">
                  {item.description || t('billing.lineItem')}
                </p>
                <p className="num text-[11px] text-muted">
                  {item.quantity} × ₹{formatRupeesPlain(item.unitPaise)}
                </p>
              </div>
              <p className="num shrink-0 text-[13px] font-medium text-ink">
                ₹{formatRupeesPlain(item.quantity * item.unitPaise)}
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="px-5 pt-4 pb-5 sm:px-6">
        <div className="flex items-end justify-between gap-3">
          <p className="text-[12px] font-semibold text-muted">{t('billing.totalDue')}</p>
          <p className="num text-[30px] leading-none font-bold tracking-tight text-ink">
            {formatINR(total)}
          </p>
        </div>
      </div>

      <div aria-hidden="true" className="notch-row opacity-90" />
      <div className="flex items-center justify-between gap-3 bg-[#fdfcf8] px-5 py-3 text-[10.5px] text-muted sm:px-6">
        {/* Never claim a payment on a bill that has none. */}
        <span>
          {bill.payment ? t('billing.paidOnDevnet') : t('billing.devnetInvoice')}
        </span>
        <span>
          {sample ? t('billing.illustrationOnly') : t('safety.testNetwork')}
        </span>
      </div>
    </article>
  );
}
