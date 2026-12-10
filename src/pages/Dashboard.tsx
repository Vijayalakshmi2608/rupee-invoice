import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  AlertTriangleIcon,
  CheckIcon,
  ClockIcon,
  PlusIcon,
  ReceiptIcon,
  SearchIcon,
  ShieldAlertIcon,
} from '../components/Icons';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
  StatusPill,
  inputClass,
} from '../components/ui';
import { ValueSincePaid } from '../components/ValueSincePaid';
import { billStatus, totalsByStatus, verifiedPayment } from '../lib/bills';
import type { Bill } from '../lib/bills';
import { useT } from '../lib/i18n';
import { formatDate, formatINR } from '../lib/money';
import { useBills } from '../lib/store';

function billMatches(bill: Bill, query: string): boolean {
  if (query === '') return true;
  const haystack = `${bill.clientName} ${bill.number} ${bill.clientNote}`.toLowerCase();
  return haystack.includes(query.toLowerCase());
}

function CopyPayLink({ token }: { token: string }) {
  const { t } = useT();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function copy() {
    const url = `${window.location.origin}/pay/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setState('copied');
      window.setTimeout(() => setState('idle'), 2200);
    } catch {
      setState('failed');
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="mt-1.5 inline-flex min-h-9 items-center gap-1.5 rounded-lg px-1 text-[11.5px] font-semibold text-primary-dark underline decoration-primary/30 underline-offset-4 hover:text-primary"
    >
      {state === 'copied' ? (
        <>
          <CheckIcon className="size-3" />
          {t('dashboard.copied')}
        </>
      ) : state === 'failed' ? (
        t('dashboard.copyFailed')
      ) : (
        t('dashboard.copyLink')
      )}
    </button>
  );
}

export function Dashboard() {
  const { t } = useT();
  const { visibleBills, demoMode, setDemoMode, storage } = useBills();
  const loading = storage === 'loading';
  const [search, setSearch] = useState('');
  const [params] = useSearchParams();
  const location = useLocation();
  const [createdNotice, setCreatedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (params.get('demo') === '1') setDemoMode(true);
  }, [params, setDemoMode]);

  useEffect(() => {
    const state = location.state as { created?: string } | null;
    if (state?.created) setCreatedNotice(state.created);
  }, [location.state]);

  const totals = useMemo(() => totalsByStatus(visibleBills), [visibleBills]);
  const filtered = useMemo(
    () =>
      [...visibleBills]
        .filter((bill) => billMatches(bill, search.trim()))
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [visibleBills, search],
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow={t('dashboard.eyebrow')}
        title={t('dashboard.title')}
        subtitle={t('dashboard.subtitle')}
        actions={
          <>
            {!demoMode ? (
              <Button variant="secondary" onClick={() => setDemoMode(true)}>
                {t('dashboard.judgeDemo')}
              </Button>
            ) : null}
            <ButtonLink to="/new">
              <PlusIcon className="size-4" />
              {t('dashboard.newBill')}
            </ButtonLink>
          </>
        }
      />

      {createdNotice ? (
        <Banner
          tone="success"
          className="mt-6"
          title={t('dashboard.createdTitle', { number: createdNotice })}
          action={
            <Button
              variant="ghost"
              className="min-h-9 px-2 text-xs"
              onClick={() => setCreatedNotice(null)}
            >
              {t('common.dismiss')}
            </Button>
          }
        >
          {t('dashboard.createdBody')}
        </Banner>
      ) : null}

      {storage === 'unavailable' ? (
        <Banner tone="danger" className="mt-6" title={t('dashboard.storageTitle')}>
          {t('dashboard.storageBody')}
        </Banner>
      ) : null}

      {demoMode ? (
        <Banner
          tone="warning"
          className="mt-6"
          title={t('dashboard.demoTitle')}
          action={
            <Button
              variant="secondary"
              className="min-h-9 px-3 text-xs"
              onClick={() => setDemoMode(false)}
            >
              {t('dashboard.exitDemo')}
            </Button>
          }
        >
          {t('dashboard.demoBody')}
        </Banner>
      ) : null}

      {loading ? (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <Card key={index} className="p-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-3 h-6 w-24" />
              <Skeleton className="mt-2 h-2.5 w-12" />
            </Card>
          ))}
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label={t('status.unpaid')}
            amount={formatINR(totals.unpaid.paise)}
            count={totals.unpaid.count}
            tone="unpaid"
            icon={<ClockIcon className="size-4" />}
          />
          <StatCard
            label={t('status.paid')}
            amount={formatINR(totals.paid.paise)}
            count={totals.paid.count}
            tone="paid"
            icon={<CheckIcon className="size-4" />}
          />
          <StatCard
            label={t('status.overdue')}
            amount={formatINR(totals.overdue.paise)}
            count={totals.overdue.count}
            tone="overdue"
            icon={<AlertTriangleIcon className="size-4" />}
          />
          <StatCard
            label={t('status.exception')}
            amount={formatINR(totals.exception.paise)}
            count={totals.exception.count}
            tone="exception"
            icon={<ShieldAlertIcon className="size-4" />}
          />
        </div>
      )}

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-ink">
          {demoMode ? t('dashboard.sampleBills') : t('dashboard.yourBills')}
        </h2>
        <div className="relative w-full sm:max-w-xs">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted" />
          <label htmlFor="bill-search" className="sr-only">
            {t('dashboard.searchLabel')}
          </label>
          <input
            id="bill-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t('dashboard.searchPlaceholder')}
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {loading ? (
        <ul className="mt-4 space-y-3" aria-label={t('dashboard.loadingBills')}>
          {[0, 1, 2].map((index) => (
            <li key={index}>
              <Card className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="w-full">
                    <Skeleton className="h-4 w-40" />
                    <Skeleton className="mt-2 h-3 w-52" />
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-6 w-20 rounded-full" />
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      ) : filtered.length === 0 ? (
        <div className="mt-4">
          {visibleBills.length === 0 ? (
            <EmptyState
              icon={<ReceiptIcon className="size-5" />}
              title={t('dashboard.emptyTitle')}
              action={
                <ButtonLink to="/new">
                  <PlusIcon className="size-4" />
                  {t('dashboard.emptyAction')}
                </ButtonLink>
              }
            >
              {t('dashboard.emptyBody')}
            </EmptyState>
          ) : (
            <EmptyState
              icon={<SearchIcon className="size-5" />}
              title={t('dashboard.noMatchTitle')}
              action={
                <Button variant="secondary" onClick={() => setSearch('')}>
                  {t('dashboard.clearSearch')}
                </Button>
              }
            >
              {t('dashboard.noMatchBody')}
            </EmptyState>
          )}
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {filtered.map((bill) => {
            const status = billStatus(bill);
            // A real bill is only reachable through its signed link.
            const href = bill.linkToken
              ? `/pay/${bill.linkToken}`
              : status === 'paid'
                ? `/receipt/${bill.id}`
                : `/pay/${bill.id}`;
            return (
              <li key={bill.id}>
                <Card className="p-4 transition-colors hover:border-[#d6cfc0]">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={href}
                          className="truncate text-[15px] font-semibold text-ink hover:text-primary"
                        >
                          {bill.clientName}
                        </Link>
                        {bill.isDemo ? (
                          <span className="rounded-full border border-line bg-[#fdfcf8] px-2 py-0.5 text-[10px] font-semibold tracking-wide text-muted uppercase">
                            {t('dashboard.samplePill')}
                          </span>
                        ) : null}
                      </div>
                      <p className="num mt-1 text-[12.5px] text-muted">
                        {bill.number} · {t('billing.due', { date: formatDate(bill.dueDate) })}
                      </p>
                      {bill.linkToken ? (
                        <CopyPayLink token={bill.linkToken} />
                      ) : (
                        <p className="mt-1.5 text-[11.5px] text-muted">
                          {bill.isDemo
                            ? t('dashboard.sampleNoLink')
                            : t('dashboard.noLink')}
                        </p>
                      )}
                      {bill.exception ? (
                        <p className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-danger">
                          <ShieldAlertIcon className="mt-0.5 size-3.5 shrink-0" />
                          {bill.exception.detail}
                        </p>
                      ) : null}
                      {(() => {
                        const payment = verifiedPayment(bill);
                        return payment ? (
                          <ValueSincePaid
                            paidPaise={bill.totalPaise}
                            tokenAmount={payment.tokenAmount}
                            token={payment.token}
                            compact
                          />
                        ) : null;
                      })()}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <p className="num text-[17px] font-bold text-ink">
                        {formatINR(bill.totalPaise)}
                      </p>
                      <StatusPill status={status} />
                    </div>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <p className="mt-8 text-[12.5px] leading-relaxed text-muted">
        {t('dashboard.footnote')}
      </p>
    </div>
  );
}
