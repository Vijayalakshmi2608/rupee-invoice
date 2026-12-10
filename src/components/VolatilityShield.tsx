import { bufferedPaise } from '../../shared/bill';
import { readVolatility } from '../../shared/history';
import { useT } from '../lib/i18n';
import { formatBpsPercent, formatINR } from '../lib/money';
import { usePriceHistory } from '../lib/usePriceHistory';
import { Banner, Card } from './ui';

function signedPercent(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '—';
  const pct = value * 100;
  return `${pct >= 0 ? '+' : '−'}${Math.abs(pct).toFixed(1)}%`;
}

/**
 * Volatility Shield.
 *
 * Shows how far SOL moved in the last day and week in rupees, suggests test
 * USDC when a day moves more than 5%, and lets the freelancer add a 0–3% price
 * buffer. The buffer is only advice here: it becomes real when it is signed
 * into the bill and the server applies it to the quote.
 */
export function VolatilityShield({
  totalPaise,
  bufferBps,
  onBufferChange,
}: {
  totalPaise: number;
  bufferBps: number;
  onBufferChange: (bps: number) => void;
}) {
  const { t } = useT();
  const history = usePriceHistory('SOL');
  const reading =
    history.status === 'ready' ? readVolatility(history.history.points) : null;

  const percent = bufferBps / 100;
  const bufferPaise = bufferedPaise(totalPaise, bufferBps) - totalPaise;

  return (
    <Card className="space-y-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-[family-name:var(--font-display)] text-[15px] font-bold text-ink">
          {t('vol.title')}
        </h2>
        <span className="text-[10.5px] font-semibold tracking-[0.12em] text-muted uppercase">
          SOL · 24h / 7d
        </span>
      </div>

      {history.status === 'loading' ? (
        <p className="text-[12.5px] text-muted" role="status">
          {t('vol.loading')}
        </p>
      ) : null}

      {reading && reading.available ? (
        <div className="space-y-2">
          <p className="num text-[13px] text-ink">
            {t('vol.moved', { change: signedPercent(reading.change24h) })}
            {reading.change7d !== null ? (
              <>
                {' '}
                {t('vol.week', { change: signedPercent(reading.change7d) })}
              </>
            ) : null}
          </p>
          <Banner tone={reading.suggestUsdc ? 'warning' : 'quiet'}>
            {reading.suggestUsdc ? t('vol.suggest') : t('vol.calm')}
          </Banner>
        </div>
      ) : null}

      {history.status === 'missing' || (reading && !reading.available) ? (
        <p className="text-[12.5px] leading-relaxed text-muted">
          {t('vol.unavailable')}
        </p>
      ) : null}

      <div className="border-t border-line/70 pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor="buffer" className="text-[13px] font-semibold text-ink">
            {t('vol.buffer')}
          </label>
          <span className="num text-[13px] font-semibold text-primary">
            {t('vol.bufferPercent', { percent: formatBpsPercent(bufferBps) })}
          </span>
        </div>

        <input
          id="buffer"
          type="range"
          min={0}
          max={3}
          step={0.25}
          value={percent}
          onChange={(event) =>
            onBufferChange(Math.round(Number(event.target.value) * 100))
          }
          aria-valuetext={t('vol.bufferPercent', { percent })}
          className="mt-2 w-full accent-[#1f6b4f]"
        />

        <p className="num mt-1 text-[12px] text-muted">
          {t('vol.bufferValue', { amount: formatINR(bufferPaise) })}
        </p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted">
          {t('vol.bufferHint')}
        </p>
      </div>
    </Card>
  );
}
