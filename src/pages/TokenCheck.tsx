import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type {
  TokenCheckReport,
  TokenCheckToken,
} from '../../shared/token-check';
import {
  AlertTriangleIcon,
  CheckIcon,
  ExternalLinkIcon,
  ShieldAlertIcon,
} from '../components/Icons';
import {
  Attribution,
  Banner,
  Button,
  Card,
  PageHeader,
  Skeleton,
  inputClass,
} from '../components/ui';
import { useT } from '../lib/i18n';
import { ApiError, fetchTokenCheck } from '../lib/api';

const compactUsd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 2,
});

function formatUsd(value: number | null, none: string): string {
  if (value === null || !Number.isFinite(value)) return none;
  const fractional = value !== 0 && Math.abs(value) < 1;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: fractional ? 8 : 2,
  }).format(value);
}

function formatUsdCompact(value: number | null, none: string): string {
  if (value === null || !Number.isFinite(value)) return none;
  return compactUsd.format(value);
}

function formatFloor(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 50_000);
}

function checkedTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

type T = ReturnType<typeof useT>['t'];

function errorTitle(error: ApiError, t: T): string {
  switch (error.code) {
    case 'missing_key':
    case 'invalid_key':
      return t('tokenCheck.errorUnavailable');
    case 'rate_limited':
      return t('tokenCheck.errorRateLimited');
    case 'not_found':
      return t('tokenCheck.errorNotFound');
    case 'network':
      return t('tokenCheck.errorNetwork');
    case 'invalid_request':
      return t('tokenCheck.errorInvalid');
    default:
      return t('tokenCheck.errorGeneric');
  }
}

function tokenLabel(token: TokenCheckToken, t: T): string {
  const symbol = token.symbol ?? t('tokenCheck.noSymbol');
  const name = token.name ?? t('tokenCheck.unnamed');
  return `${symbol} · ${name}`;
}

function RuleRow({
  label,
  value,
  met,
}: {
  label: string;
  value: string;
  met: boolean;
}) {
  return (
    <li className="flex items-start justify-between gap-3 border-t border-line/70 py-2.5 first:border-0 first:pt-0">
      <span className="flex items-start gap-2 text-[13px] leading-relaxed text-ink">
        {met ? (
          <CheckIcon className="mt-0.5 size-4 shrink-0 text-primary" />
        ) : (
          <AlertTriangleIcon className="mt-0.5 size-4 shrink-0 text-danger" />
        )}
        {label}
      </span>
      <span className="num shrink-0 text-right text-[13px] font-semibold text-muted">
        {value}
      </span>
    </li>
  );
}

function TokenReport({ report }: { report: TokenCheckReport }) {
  const { t, locale } = useT();
  const accepted = report.decision === 'accepted';
  const reserve = report.topPool?.reserveUsd ?? null;
  const floor = formatFloor(report.rule.minTopPoolUsd);
  const reserveText = formatUsdCompact(reserve, t('tokenCheck.noReserve'));

  const verdict =
    report.reason === 'no_price'
      ? t('tokenCheck.reasonNoPrice')
      : report.reason === 'no_pool'
        ? t('tokenCheck.reasonNoPool')
        : report.reason === 'thin_liquidity'
          ? t('tokenCheck.reasonThin', { reserve: reserveText, floor })
          : t('tokenCheck.reasonAccepted', { reserve: reserveText, floor });

  return (
    <div aria-live="polite">
      <Card
        className={`mt-4 p-5 ${
          accepted ? 'border-[#bcdccf] bg-primary-soft' : 'border-[#efc4bf] bg-danger-soft'
        }`}
      >
        <div className="flex items-start gap-3">
          <span
            className={`grid size-10 shrink-0 place-items-center rounded-full text-white ${
              accepted ? 'bg-primary' : 'bg-danger'
            }`}
          >
            {accepted ? (
              <CheckIcon className="size-5" />
            ) : (
              <AlertTriangleIcon className="size-5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
              {t('tokenCheck.title')}
            </p>
            <h2
              className={`mt-1 font-[family-name:var(--font-display)] text-[20px] leading-tight font-bold ${
                accepted ? 'text-primary-dark' : 'text-danger'
              }`}
            >
              {accepted ? t('tokenCheck.acceptedTitle') : t('tokenCheck.rejectedTitle')}
            </h2>
            <p className="num mt-1.5 text-[13.5px] font-semibold text-ink">
              {tokenLabel(report.token, t)}
            </p>
            <p className="mt-1 text-[13px] leading-relaxed text-ink/80">{verdict}</p>
          </div>
        </div>
      </Card>

      <Card className="mt-4 p-5">
        <h3 className="font-[family-name:var(--font-display)] text-[15px] font-bold text-ink">
          {t('tokenCheck.reported')}
        </h3>

        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('tokenCheck.price')}
            </dt>
            <dd className="num mt-0.5 text-[15px] font-semibold text-ink">
              {formatUsd(report.token.priceUsd, t('tokenCheck.notReported'))}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('tokenCheck.topPoolReserve')}
            </dt>
            <dd className="num mt-0.5 text-[15px] font-semibold text-ink">
              {reserveText}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('tokenCheck.topPool')}
            </dt>
            <dd className="mt-0.5 text-[13.5px] font-semibold text-ink">
              {report.topPool?.name ?? t('tokenCheck.noPool')}
              {report.topPool?.dex ? (
                <span className="mt-0.5 block text-[11.5px] font-normal text-muted">
                  {t('tokenCheck.dex', { dex: report.topPool.dex })}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('tokenCheck.volume')}
            </dt>
            <dd className="num mt-0.5 text-[15px] font-semibold text-ink">
              {formatUsdCompact(
                report.topPool?.volume24hUsd ?? null,
                t('tokenCheck.noReserve'),
              )}
            </dd>
          </div>
        </dl>

        <dl className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('tokenCheck.reserveAll')}
            </dt>
            <dd className="num mt-0.5 text-[13px] text-ink">
              {formatUsdCompact(
                report.token.totalReserveUsd,
                t('tokenCheck.noReserve'),
              )}
            </dd>
          </div>
          <div className="rounded-xl border border-line px-3.5 py-2.5">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('tokenCheck.decimals')}
            </dt>
            <dd className="num mt-0.5 text-[13px] text-ink">
              {report.token.decimals ?? t('tokenCheck.notReported')}
            </dd>
          </div>
        </dl>

        <div className="mt-4 border-t border-line/70 pt-3">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
            {t('tokenCheck.mint')}
          </p>
          <p className="num mt-1 font-mono text-[12px] break-all text-ink">
            {report.mint}
          </p>
          <a
            href={`https://explorer.solana.com/address/${encodeURIComponent(report.mint)}`}
            target="_blank"
            rel="noreferrer noopener"
            className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-primary underline decoration-primary/30 underline-offset-4"
          >
            {t('tokenCheck.openExplorer')}
            <ExternalLinkIcon className="size-3" />
          </a>
        </div>

        <ul className="mt-4 border-t border-line/70 pt-3">
          <RuleRow
            label={t('tokenCheck.rulePrice')}
            value={formatUsd(report.token.priceUsd, t('tokenCheck.notReported'))}
            met={report.reason !== 'no_price'}
          />
          <RuleRow
            label={t('tokenCheck.ruleFloor', { floor })}
            value={reserveText}
            met={
              reserve !== null &&
              Number.isFinite(reserve) &&
              reserve >= report.rule.minTopPoolUsd
            }
          />
        </ul>

        <p className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3 text-[11.5px] text-muted">
          <span>
            {t('tokenCheck.checked', {
              time: checkedTime(report.checkedAt, locale),
              source: report.cached ? t('tokenCheck.cached') : t('tokenCheck.fresh'),
            })}
          </span>
          <Attribution />
        </p>
      </Card>
    </div>
  );
}

export function TokenCheck() {
  const { t } = useT();
  const [mint, setMint] = useState('');
  const [report, setReport] = useState<TokenCheckReport | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => controller.current?.abort();
  }, []);

  const rules = [
    {
      value: '$50,000',
      label: t('tokenCheck.rule1Label'),
      detail: t('tokenCheck.rule1Body'),
    },
    {
      value: t('tokenCheck.rule2Value'),
      label: t('tokenCheck.rule2Label'),
      detail: t('tokenCheck.rule2Body'),
    },
    {
      value: '±1%',
      label: t('tokenCheck.rule3Label'),
      detail: t('tokenCheck.rule3Body'),
    },
  ];

  async function runCheck() {
    const value = mint.trim();
    controller.current?.abort();

    if (value === '') {
      setReport(null);
      setError(new ApiError('invalid_request', t('tokenCheck.emptyMint'), 0));
      return;
    }

    const next = new AbortController();
    controller.current = next;
    setLoading(true);
    setError(null);
    setReport(null);

    try {
      const result = await fetchTokenCheck(value, next.signal);
      if (next.signal.aborted) return;
      setReport(result);
      setMint(result.mint);
    } catch (caught) {
      if (next.signal.aborted) return;
      if (caught instanceof DOMException && caught.name === 'AbortError') return;
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError('upstream_error', t('tokenCheck.errorGeneric'), 0),
      );
    } finally {
      if (!next.signal.aborted) setLoading(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runCheck();
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow={t('tokenCheck.eyebrow')}
        title={t('tokenCheck.title')}
        subtitle={t('tokenCheck.subtitle')}
      />

      <Banner tone="quiet" className="mt-5" title={t('tokenCheck.readOnlyTitle')}>
        {t('tokenCheck.readOnlyBody')}
      </Banner>

      <Card className="mt-4 p-5">
        <form onSubmit={onSubmit} noValidate>
          <label htmlFor="token-mint" className="text-sm font-semibold text-ink">
            {t('tokenCheck.formLabel')}
          </label>
          <p id="token-mint-hint" className="mt-1 text-[12.5px] leading-relaxed text-muted">
            {t('tokenCheck.formHint')}
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              id="token-mint"
              name="mint"
              type="text"
              value={mint}
              onChange={(event) => setMint(event.target.value)}
              placeholder="EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
              aria-describedby="token-mint-hint"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className={`${inputClass} font-mono text-[13px]`}
            />
            <Button type="submit" disabled={loading} className="shrink-0">
              {loading ? t('tokenCheck.checking') : t('tokenCheck.check')}
            </Button>
          </div>
        </form>
      </Card>

      {loading ? (
        <Card className="mt-4 p-5" aria-busy="true">
          <p role="status" className="text-[12.5px] text-muted">
            {t('tokenCheck.loading')}
          </p>
          <Skeleton className="mt-3 h-6 w-56" />
          <Skeleton className="mt-2 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-2/3" />
        </Card>
      ) : null}

      {error ? (
        <Banner
          tone="danger"
          className="mt-4"
          title={errorTitle(error, t)}
          action={
            <Button
              variant="secondary"
              className="min-h-10 px-3 text-xs"
              onClick={() => void runCheck()}
            >
              {t('common.tryAgain')}
            </Button>
          }
        >
          {error.message}
          {error.retryAfterSeconds
            ? ` ${t('tokenCheck.retryIn', { seconds: error.retryAfterSeconds })}`
            : ''}
          {error.code === 'invalid_key' || error.code === 'missing_key' ? (
            <span className="mt-1 block">{t('tokenCheck.keyHint')}</span>
          ) : null}
        </Banner>
      ) : null}

      {report ? <TokenReport report={report} /> : null}

      <Card className="mt-4 p-5">
        <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-[16px] font-bold text-ink">
          <ShieldAlertIcon className="size-4 text-primary" />
          {t('tokenCheck.ruleTitle')}
        </h2>
        <dl className="mt-4 space-y-4">
          {rules.map((entry) => (
            <div
              key={entry.label}
              className="flex gap-4 border-t border-line/70 pt-4 first:border-0 first:pt-0"
            >
              <dt className="num w-24 shrink-0 font-[family-name:var(--font-display)] text-[17px] font-bold text-primary">
                {entry.value}
              </dt>
              <dd>
                <p className="text-[13.5px] font-semibold text-ink">{entry.label}</p>
                <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                  {entry.detail}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Banner
        tone="warning"
        className="mt-4"
        title={t('tokenCheck.noPaymentTitle')}
      >
        {t('tokenCheck.noPaymentBody')}
      </Banner>

      <p className="mt-4 flex items-center justify-between gap-3 text-[11.5px] text-muted">
        <span>{t('tokenCheck.footer')}</span>
        <Attribution />
      </p>
    </div>
  );
}
