import { useEffect, useRef, useState } from 'react';
import type { Quote, QuoteEnvelope, QuoteToken } from '../../shared/quote';
import { fetchQuote, QuoteRequestError } from '../lib/api';
import { useT } from '../lib/i18n';
import { formatBpsPercent, formatINR } from '../lib/money';
import { CheckIcon, ClockIcon, OfflineIcon, RefreshIcon } from './Icons';
import { Attribution, Banner, Button, Card, Skeleton } from './ui';

type Status = 'loading' | 'ready' | 'error';

export interface QuoteSnapshot {
  quote: Quote | null;
  quoteToken: string | null;
  expired: boolean;
  signing: 'ok' | 'unconfigured';
}

function countdownLabel(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

function quoteTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * The client-facing quote: token choice, a server-provided amount bound to this
 * bill, a two-minute countdown and the USDC peg guard. When the quote expires
 * the amount is struck out — it must never be reused for a payment.
 */
export function QuoteCard({
  paise,
  billRef,
  billToken = null,
  onQuote,
  presented = null,
  locked = false,
  onPresented,
  className = '',
}: {
  paise: number;
  billRef: string;
  /**
   * The signed bill token. When present the quote is made from the signed bill,
   * so its amount and price buffer cannot be edited in the browser.
   */
  billToken?: string | null;
  onQuote?: (snapshot: QuoteSnapshot) => void;
  /**
   * The signed quote this bill was presented at. When set it is shown and
   * reused instead of fetching a new rate, so checks keep comparing devnet
   * with the figures a payment was actually made against.
   */
  presented?: { quote: Quote; quoteToken: string } | null;
  /** A verified payment is final: no refresh and no token switch. */
  locked?: boolean;
  onPresented?: (kept: { quote: Quote; quoteToken: string }) => void;
  className?: string;
}) {
  const { t, locale } = useT();
  const [token, setToken] = useState<QuoteToken>('USDC');
  const [ignorePresented, setIgnorePresented] = useState(false);
  const [nonce, setNonce] = useState(0);
  const [status, setStatus] = useState<Status>('loading');
  const [envelope, setEnvelope] = useState<QuoteEnvelope | null>(null);
  const [error, setError] = useState<QuoteRequestError | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  const onQuoteRef = useRef(onQuote);
  onQuoteRef.current = onQuote;

  const onPresentedRef = useRef(onPresented);
  onPresentedRef.current = onPresented;

  // Only an explicit refresh (or a token switch) leaves the kept quote behind.
  const activePresented = ignorePresented ? null : presented;

  useEffect(() => {
    if (activePresented) {
      setStatus('ready');
      setError(null);
      setEnvelope({
        quote: activePresented.quote,
        quoteToken: activePresented.quoteToken,
        meta: { cached: false, signing: 'ok' },
      });
      setEndsAt(new Date(activePresented.quote.expiresAt).getTime());
      setNowMs(Date.now());
      if (token !== activePresented.quote.token) setToken(activePresented.quote.token);
      return;
    }

    const controller = new AbortController();
    setStatus('loading');
    setError(null);
    setEnvelope(null);
    setEndsAt(null);

    fetchQuote({ token, billToken, paise, ref: billRef }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setEnvelope(result);
        setEndsAt(Date.now() + result.quote.ttlSeconds * 1000);
        setNowMs(Date.now());
        setStatus('ready');
        if (result.quoteToken) {
          onPresentedRef.current?.({
            quote: result.quote,
            quoteToken: result.quoteToken,
          });
        }
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        if (caught instanceof DOMException && caught.name === 'AbortError') return;
        setError(
          caught instanceof QuoteRequestError
            ? caught
            : new QuoteRequestError(
                'upstream_error',
                'The quote could not be loaded. Try again.',
              ),
        );
        setStatus('error');
      });

    return () => controller.abort();
  }, [activePresented, paise, billRef, billToken, token, nonce]);

  useEffect(() => {
    if (status !== 'ready') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    function goOnline() {
      setOnline(true);
      setNonce((value) => value + 1);
    }
    function goOffline() {
      setOnline(false);
    }
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  const quote = envelope?.quote ?? null;
  const remaining =
    endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - nowMs) / 1000));
  const expired = status === 'ready' && endsAt !== null && remaining <= 0;
  const progress =
    quote && endsAt && quote.ttlSeconds > 0
      ? Math.max(0, Math.min(1, (endsAt - nowMs) / (quote.ttlSeconds * 1000)))
      : 0;

  useEffect(() => {
    onQuoteRef.current?.({
      quote,
      quoteToken: envelope?.quoteToken ?? null,
      expired,
      signing: envelope?.meta.signing ?? 'unconfigured',
    });
  }, [quote, envelope, expired]);

  const refresh = () => {
    setIgnorePresented(true);
    setNonce((value) => value + 1);
  };

  const chooseToken = (option: QuoteToken) => {
    if (option === token) return;
    // The other token needs a fresh server quote for it.
    setIgnorePresented(true);
    setToken(option);
  };

  return (
    <Card className={`p-5 ${className}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-[15px] font-bold text-ink">
          {t('quote.payWith')}
        </h2>
        <div
          role="group"
          aria-label={t('quote.payWith')}
          className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-[#fdfcf8] p-1"
        >
          {(['USDC', 'SOL'] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={token === option}
              onClick={() => chooseToken(option)}
              disabled={locked}
              className={[
                'num inline-flex min-h-10 items-center justify-center rounded-lg px-3 text-[13px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                token === option
                  ? 'bg-card text-ink shadow-paper'
                  : 'text-muted hover:text-ink',
              ].join(' ')}
            >
              {option === 'USDC' ? t('quote.testUsdc') : t('quote.sol')}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-2 text-[12px] leading-relaxed text-muted">{t('quote.tokenHint')}</p>

      {status === 'loading' ? (
        <div className="mt-4" aria-busy="true" aria-label={t('quote.loadingAria')}>
          <Skeleton className="h-9 w-44" />
          <Skeleton className="mt-3 h-3 w-56" />
          <Skeleton className="mt-4 h-2 w-full" />
        </div>
      ) : null}

      {status === 'error' && error ? (
        <div className="mt-4">
          <Banner
            tone={online ? 'danger' : 'warning'}
            title={
              !online
                ? t('quote.offlineTitle')
                : error.code === 'rate_limited'
                  ? t('quote.rateLimitedTitle')
                  : error.code === 'missing_key' || error.code === 'invalid_key'
                    ? t('quote.keyTitle')
                    : t('quote.errorTitle')
            }
            action={
              <Button
                variant="secondary"
                className="min-h-10 px-3 text-xs"
                onClick={refresh}
              >
                {t('common.retry')}
              </Button>
            }
          >
            {!online ? t('quote.offlineBody') : error.message}
            {error.retryAfterSeconds
              ? ` ${t('quote.retryAfter', { seconds: error.retryAfterSeconds })}`
              : ''}
          </Banner>
          {error.code === 'invalid_key' || error.code === 'missing_key' ? (
            <p className="mt-2 text-[12px] leading-relaxed text-muted">
              {t('quote.keyHint')}
            </p>
          ) : null}
        </div>
      ) : null}

      {status === 'ready' && quote ? (
        <div className="mt-4">
          <p
            className={[
              'num text-[36px] leading-none font-bold tracking-tight',
              expired ? 'text-muted line-through' : 'text-ink',
            ].join(' ')}
          >
            {quote.tokenAmount}{' '}
            <span className="text-[18px] font-semibold">{quote.token}</span>
          </p>
          <p className="mt-2 text-[13.5px] text-muted">
            {t('quote.forLabel')}{' '}
            <span className="num font-semibold text-ink">
              {formatINR(quote.paise)}
            </span>{' '}
            · 1 {quote.token} ={' '}
            <span className="num">
              {formatINR(Math.round(quote.inrPerToken * 100))}
            </span>
          </p>

          {quote.bufferBps > 0 ? (
            <div className="mt-3 rounded-lg border border-line/70 bg-[#fdfcf8] px-3 py-2 text-[12px]">
              <p className="flex items-baseline justify-between gap-2 text-muted">
                <span>{t('pay.billAmount')}</span>
                <span className="num text-ink">{formatINR(quote.paise)}</span>
              </p>
              <p className="mt-0.5 flex items-baseline justify-between gap-2 text-muted">
                <span>
                  {t('pay.bufferLine', {
                    percent: formatBpsPercent(quote.bufferBps),
                  })}
                </span>
                <span className="num text-ink">{formatINR(quote.bufferPaise)}</span>
              </p>
              <p className="mt-1 flex items-baseline justify-between gap-2 border-t border-line/70 pt-1 font-semibold text-ink">
                <span>{t('pay.payTotal')}</span>
                <span className="num">{formatINR(quote.payablePaise)}</span>
              </p>
            </div>
          ) : null}

          <div className="mt-4">
            <div className="flex items-center justify-between gap-3 text-[12px]">
              <span
                role="timer"
                aria-live="off"
                className={`inline-flex items-center gap-1.5 font-semibold ${
                  expired ? 'text-danger' : 'text-muted'
                }`}
              >
                <ClockIcon className="size-3.5" />
                {expired
                  ? t('quote.rateExpired')
                  : t('quote.rateLocked', { time: countdownLabel(remaining) })}
              </span>
              <span className="num text-muted">
                {t('quote.quoted', { time: quoteTime(quote.quotedAt, locale) })}
              </span>
            </div>
            <div
              className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"
              role="presentation"
            >
              <div
                className={`h-full rounded-full ${
                  expired ? 'bg-danger' : 'bg-primary'
                }`}
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>

          {quote.peg ? (
            quote.peg.breached ? (
              <Banner
                tone="warning"
                className="mt-4"
                title={t('quote.pegBreachedTitle', {
                  percent: (quote.peg.deviation * 100).toFixed(1),
                })}
              >
                {t('quote.pegBreachedBody', {
                  price: quote.peg.usdPrice.toFixed(4),
                })}
              </Banner>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-[12.5px] text-muted">
                <CheckIcon className="size-3.5 text-primary" />
                {t('quote.pegWithin', { price: quote.peg.usdPrice.toFixed(4) })}
              </p>
            )
          ) : null}

          {activePresented ? (
            <Banner
              tone="quiet"
              className="mt-4"
              title={t('quote.keptTitle')}
            >
              {t('quote.keptBody')}
            </Banner>
          ) : null}

          {expired ? (
            <Banner
              tone="warning"
              className="mt-4"
              title={t('quote.expiredTitle')}
              action={
                locked ? undefined : (
                  <Button
                    variant="secondary"
                    className="min-h-10 px-3 text-xs"
                    onClick={refresh}
                  >
                    {activePresented ? t('quote.useFresh') : t('quote.refresh')}
                  </Button>
                )
              }
            >
              {locked ? t('quote.expiredKept') : t('quote.expiredUnpaid')}
            </Banner>
          ) : null}

          {envelope?.meta.signing === 'unconfigured' ? (
            <Banner
              tone="danger"
              className="mt-4"
              title={t('quote.signingMissingTitle')}
            >
              {t('quote.signingMissingBody')}
            </Banner>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
            <Attribution />
            {locked ? null : (
              <Button
                variant="ghost"
                className="min-h-10 px-2 text-[12.5px]"
                onClick={refresh}
              >
                <RefreshIcon className="size-3.5" />
                {activePresented ? t('quote.useFresh') : t('quote.refreshRate')}
              </Button>
            )}
          </div>

          <p className="mt-2 flex items-center gap-1.5 text-[11.5px] text-muted">
            <CheckIcon className="size-3" />
            {envelope?.meta.cached
              ? t('quote.cachedRate')
              : t('quote.freshRate')}
            {quote.dataUpdatedAt
              ? ` · ${t('quote.dataAt', {
                  time: quoteTime(quote.dataUpdatedAt, locale),
                })}`
              : ''}
          </p>
        </div>
      ) : null}

      {!online ? (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-muted">
          <OfflineIcon className="size-3.5" />
          {t('quote.offlineNote')}
        </p>
      ) : null}
    </Card>
  );
}
