import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { BillStatus } from '../lib/bills';
import { useT } from '../lib/i18n';
import {
  AlertTriangleIcon,
  CheckIcon,
  ClockIcon,
  InfoIcon,
  ShieldAlertIcon,
} from './Icons';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const buttonStyles: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-white hover:bg-primary-dark active:bg-primary-dark shadow-[0_1px_0_rgba(0,0,0,0.06)]',
  secondary:
    'bg-card text-ink border border-line hover:border-ink/25 hover:bg-[#fdfcf9]',
  ghost: 'bg-transparent text-primary hover:bg-primary-soft',
  danger: 'bg-danger text-white hover:bg-[#961f19]',
};

export function buttonClass(
  variant: ButtonVariant = 'primary',
  fullWidth = false,
): string {
  return [
    'inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 text-[15px] font-semibold',
    'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
    buttonStyles[variant],
    fullWidth ? 'w-full' : '',
  ].join(' ');
}

export function Button({
  variant = 'primary',
  fullWidth,
  className = '',
  type = 'button',
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}) {
  return (
    <button
      type={type}
      className={`${buttonClass(variant, fullWidth)} ${className}`}
      {...props}
    />
  );
}

export function ButtonLink({
  to,
  variant = 'primary',
  fullWidth,
  className = '',
  children,
}: {
  to: string;
  variant?: ButtonVariant;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={`${buttonClass(variant, fullWidth)} ${className}`}>
      {children}
    </Link>
  );
}

export function Card({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: ReactNode;
  className?: string;
  as?: 'div' | 'section' | 'article' | 'li';
}) {
  return (
    <Tag
      className={`rounded-[12px] border border-line bg-card shadow-paper ${className}`}
    >
      {children}
    </Tag>
  );
}

const statusStyle: Record<
  BillStatus,
  { className: string; icon: ReactNode; labelKey: 'status.unpaid' | 'status.paid' | 'status.overdue' | 'status.exception' }
> = {
  unpaid: {
    className: 'border border-line bg-[#fdfcf8] text-muted',
    icon: <ClockIcon className="size-4" />,
    labelKey: 'status.unpaid',
  },
  paid: {
    className: 'border border-[#bcdccf] bg-primary-soft text-primary-dark',
    icon: <CheckIcon className="size-4" />,
    labelKey: 'status.paid',
  },
  overdue: {
    className: 'border border-[#efd49a] bg-gold-soft text-[#6b4a06]',
    icon: <AlertTriangleIcon className="size-4" />,
    labelKey: 'status.overdue',
  },
  exception: {
    className: 'border border-[#efc4bf] bg-danger-soft text-danger',
    icon: <ShieldAlertIcon className="size-4" />,
    labelKey: 'status.exception',
  },
};

/** Status is never colour alone: icon plus the word, always. */
export function StatusPill({ status }: { status: BillStatus }) {
  const { t } = useT();
  const style = statusStyle[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${style.className}`}
    >
      {style.icon}
      {t(style.labelKey)}
    </span>
  );
}

type BannerTone = 'info' | 'warning' | 'danger' | 'success' | 'quiet';

const bannerStyles: Record<BannerTone, { wrapper: string; icon: ReactNode }> = {
  info: {
    wrapper: 'border-primary/25 bg-primary-soft text-primary-dark',
    icon: <InfoIcon className="size-5" />,
  },
  warning: {
    wrapper: 'border-[#efd49a] bg-gold-soft text-[#5f4206]',
    icon: <AlertTriangleIcon className="size-5" />,
  },
  danger: {
    wrapper: 'border-[#efc4bf] bg-danger-soft text-danger',
    icon: <ShieldAlertIcon className="size-5" />,
  },
  success: {
    wrapper: 'border-[#bcdccf] bg-primary-soft text-primary-dark',
    icon: <CheckIcon className="size-5" />,
  },
  quiet: {
    wrapper: 'border-line bg-[#fdfcf8] text-muted',
    icon: <InfoIcon className="size-5" />,
  },
};

export function Banner({
  tone = 'info',
  title,
  children,
  action,
  className = '',
}: {
  tone?: BannerTone;
  title?: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const style = bannerStyles[tone];
  return (
    <div
      className={`flex items-start gap-3 rounded-[12px] border px-4 py-3 text-sm ${style.wrapper} ${className}`}
    >
      <span className="mt-0.5 shrink-0">{style.icon}</span>
      <div className="min-w-0 flex-1">
        {title ? <p className="font-semibold">{title}</p> : null}
        {children ? (
          <div className={title ? 'mt-0.5 opacity-90' : 'opacity-90'}>{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1.5 text-xs font-semibold tracking-[0.14em] text-muted uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[32px]">
          {title}
        </h1>
        {subtitle ? (
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-muted">
            {subtitle}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  children,
  optional,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  htmlFor: string;
  children: ReactNode;
  optional?: boolean;
}) {
  const { t } = useT();
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="flex items-baseline justify-between text-sm font-semibold text-ink"
      >
        <span>{label}</span>
        {optional ? (
          <span className="text-xs font-normal text-muted">
            {t('common.optional')}
          </span>
        ) : null}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} role="alert" className="text-sm text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${htmlFor}-hint`} className="text-[13px] leading-relaxed text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const inputClass =
  'block w-full min-h-12 rounded-xl border border-line bg-card px-3.5 py-2.5 text-[15px] text-ink placeholder:text-[#8d9a94] focus:border-primary focus:outline-none focus-visible:outline-2 focus-visible:outline-primary';

export function StatCard({
  label,
  amount,
  count,
  tone,
  icon,
}: {
  label: string;
  amount: string;
  count: number;
  tone: BillStatus;
  icon: ReactNode;
}) {
  const { t } = useT();
  const accent: Record<BillStatus, string> = {
    unpaid: 'text-muted',
    paid: 'text-primary',
    overdue: 'text-[#8a5c04]',
    exception: 'text-danger',
  };
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-semibold text-muted">{label}</span>
        <span className={accent[tone]}>{icon}</span>
      </div>
      <p className={`num mt-2 text-[22px] leading-none font-bold ${accent[tone]}`}>
        {amount}
      </p>
      <p className="mt-1.5 text-xs text-muted">
        {count} {t(count === 1 ? 'common.billOne' : 'common.billMany')}
      </p>
    </Card>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Card className="px-6 py-12 text-center">
      {icon ? (
        <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
          {icon}
        </div>
      ) : null}
      <h2 className="text-lg font-bold text-ink">{title}</h2>
      {children ? (
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-muted">
          {children}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </Card>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton rounded-lg ${className}`} aria-hidden="true" />;
}

export function Attribution({ className = '' }: { className?: string }) {
  const { t } = useT();
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noreferrer noopener"
      className={`inline-flex items-center gap-1.5 text-xs text-muted underline decoration-line underline-offset-2 hover:text-ink ${className}`}
    >
      {t('attribution.dataBy')}
    </a>
  );
}
