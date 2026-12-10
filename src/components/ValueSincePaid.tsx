import { valueSincePaid } from '../../shared/history';
import { useT } from '../lib/i18n';
import { formatINR } from '../lib/money';
import { usePriceHistory } from '../lib/usePriceHistory';
import { Sparkline } from './Sparkline';

function signedPercent(value: number): string {
  const pct = value * 100;
  const sign = pct > 0 ? '+' : pct < 0 ? '−' : '';
  // A tiny move keeps more decimals so it never reads as a flat 0.00%.
  const decimals = Math.abs(pct) < 0.01 ? 3 : Math.abs(pct) < 0.1 ? 2 : 1;
  return `${sign}${Math.abs(pct).toFixed(decimals)}%`;
}

/**
 * What the tokens received are worth in rupees now, against the bill's rupee
 * amount at payment time. Every figure comes from CoinGecko history; when that
 * is missing the block says “Cannot verify” rather than inventing a number.
 */
export function ValueSincePaid({
  paidPaise,
  tokenAmount,
  token,
  compact = false,
}: {
  paidPaise: number;
  tokenAmount: string;
  token: 'SOL' | 'USDC';
  compact?: boolean;
}) {
  const { t } = useT();
  const history = usePriceHistory(token);

  const value =
    history.status === 'ready'
      ? valueSincePaid({
          paidPaise,
          tokenAmount,
          points: history.history.points,
        })
      : null;

  const headline = (
    <p className="text-[10.5px] font-semibold tracking-[0.14em] text-muted uppercase">
      {t('value.eyebrow')}
    </p>
  );

  if (history.status === 'loading') {
    return (
      <div className={compact ? 'mt-2' : ''}>
        {headline}
        <p className="mt-1 text-[12px] text-muted" role="status">
          {t('value.loading')}
        </p>
      </div>
    );
  }

  if (!value) {
    return (
      <div className={compact ? 'mt-2' : ''}>
        {headline}
        <p className="mt-1 text-[12.5px] font-semibold text-muted">
          {t('value.cannot')}
        </p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted">
          {t('value.cannotBody')}
        </p>
      </div>
    );
  }

  const positive = value.changePaise >= 0;

  if (compact) {
    return (
      <div className="mt-2 rounded-lg border border-line/70 bg-[#fdfcf8] px-2.5 py-2">
        <div className="flex items-center justify-between gap-2">
          {headline}
          {history.status === 'ready' ? (
            <Sparkline
              points={history.history.points}
              label={t('value.sparklineAria', { asset: token })}
            />
          ) : null}
        </div>
        <p className="num mt-0.5 text-[12px] text-ink">
          {formatINR(value.thenPaise)} → {formatINR(value.nowPaise)}{' '}
          <span className={positive ? 'text-primary' : 'text-danger'}>
            {signedPercent(value.changePct)}
          </span>
        </p>
        <p className="text-[10px] text-muted">{t('value.infoOnly')}</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3 print:bg-white">
      <div className="flex flex-wrap items-start justify-between gap-2">
        {headline}
        {history.status === 'ready' ? (
          <Sparkline
            points={history.history.points}
            label={t('value.sparklineAria', { asset: token })}
          />
        ) : null}
      </div>

      <dl className="mt-2 grid grid-cols-3 gap-2">
        <div>
          <dt className="text-[10.5px] text-muted">{t('value.then')}</dt>
          <dd className="num text-[13px] font-semibold text-ink">
            {formatINR(value.thenPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] text-muted">{t('value.now')}</dt>
          <dd className="num text-[13px] font-semibold text-ink">
            {formatINR(value.nowPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-[10.5px] text-muted">{t('value.change')}</dt>
          <dd
            className={`num text-[13px] font-semibold ${
              positive ? 'text-primary' : 'text-danger'
            }`}
          >
            {positive ? '+' : '−'}
            {formatINR(Math.abs(value.changePaise))} ({signedPercent(value.changePct)})
          </dd>
        </div>
      </dl>

      <p className="mt-1.5 text-[10.5px] text-muted">{t('value.infoOnly')}</p>
    </div>
  );
}
