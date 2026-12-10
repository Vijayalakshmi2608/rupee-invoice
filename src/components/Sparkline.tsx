import { sparklinePoints } from '../../shared/history';
import type { PricePoint } from '../../shared/history';

/**
 * A 7-day price line. It carries only the shape of the series: the exact
 * figures are always shown as text beside it.
 */
export function Sparkline({
  points,
  label,
  className = '',
}: {
  points: PricePoint[];
  label: string;
  className?: string;
}) {
  const path = sparklinePoints(points, 96, 26);
  if (!path) return null;

  const first = points[0]?.inr ?? 0;
  const last = points[points.length - 1]?.inr ?? 0;
  const rising = last >= first;

  return (
    <svg
      viewBox="0 0 96 26"
      role="img"
      aria-label={label}
      preserveAspectRatio="none"
      className={`h-[26px] w-24 shrink-0 ${rising ? 'text-primary' : 'text-danger'} ${className}`}
    >
      <polyline
        points={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
