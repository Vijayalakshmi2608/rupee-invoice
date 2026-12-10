import { NavLink, Link, Outlet } from 'react-router-dom';
import { useT } from '../lib/i18n';
import type { Lang } from '../lib/i18n';
import { Attribution } from './ui';
import { SparkleIcon } from './Icons';

export function BrandMark({ size = 36 }: { size?: number }) {
  return (
    <span
      aria-hidden="true"
      className="grid shrink-0 place-items-center rounded-[10px] bg-primary font-[family-name:var(--font-display)] font-extrabold text-white"
      style={{ width: size, height: size, fontSize: size * 0.56 }}
    >
      ₹
    </span>
  );
}

const navItems = [
  { to: '/dashboard', key: 'nav.dashboard' },
  { to: '/new', key: 'nav.newBill' },
  { to: '/token-check', key: 'nav.tokenCheck' },
  { to: '/settings', key: 'nav.settings' },
] as const;

const languageOptions: { lang: Lang; labelKey: 'lang.en' | 'lang.ta' }[] = [
  { lang: 'en', labelKey: 'lang.en' },
  { lang: 'ta', labelKey: 'lang.ta' },
];

/** English / தமிழ் switch. Remembered on this device by the provider. */
export function LanguageToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useT();
  return (
    <div
      role="group"
      aria-label={t('lang.label')}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg border border-line bg-card p-0.5 ${className}`}
    >
      {languageOptions.map((option) => (
        <button
          key={option.lang}
          type="button"
          lang={option.lang}
          aria-pressed={lang === option.lang}
          onClick={() => setLang(option.lang)}
          className={[
            'min-h-8 rounded-md px-2 text-[11.5px] font-semibold transition-colors',
            lang === option.lang
              ? 'bg-primary-soft text-primary-dark'
              : 'text-muted hover:text-ink',
          ].join(' ')}
        >
          {t(option.labelKey)}
        </button>
      ))}
    </div>
  );
}

function SiteHeader() {
  const { t } = useT();
  // Sticky only once the nav fits on one row: a tall pinned header would eat a
  // phone’s viewport.
  return (
    <header className="z-20 border-b border-line/80 bg-paper/85 backdrop-blur sm:sticky sm:top-0">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:px-6">
        <Link
          to="/"
          className="flex min-h-12 items-center gap-2.5 rounded-lg pr-2"
          aria-label={t('a11y.home', { name: t('brand.name') })}
        >
          <BrandMark />
          <span className="font-[family-name:var(--font-display)] text-[15px] font-bold tracking-tight text-ink">
            {t('brand.name')}
          </span>
        </Link>
        {/* On a narrow screen the links wrap onto their own row instead of
            scrolling sideways, which would clip the longer Tamil labels. */}
        <nav
          aria-label={t('a11y.mainNav')}
          className="order-3 w-full sm:order-none sm:ml-auto sm:-mr-1 sm:w-auto"
        >
          <ul className="flex flex-wrap items-center gap-0.5 sm:justify-end">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    [
                      'inline-flex min-h-12 items-center rounded-lg px-3 text-[13.5px] font-semibold whitespace-nowrap transition-colors',
                      isActive
                        ? 'bg-primary-soft text-primary-dark'
                        : 'text-muted hover:bg-[#f2eee4] hover:text-ink',
                    ].join(' ')
                  }
                >
                  {t(item.key)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <LanguageToggle className="hidden md:inline-flex" />
      </div>
    </header>
  );
}

function SiteFooter() {
  const { t } = useT();
  return (
    <footer className="mt-16 border-t border-line bg-[#f7f3ea]/60">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <BrandMark size={32} />
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-display)] text-sm font-bold text-ink">
                {t('brand.name')}
              </p>
              <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-muted">
                {t('brand.tagline')}
              </p>
              <LanguageToggle className="mt-3" />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2 text-[13px] text-muted">
            <p className="flex min-w-0 items-start gap-1.5 font-medium text-ink">
              <SparkleIcon className="mt-0.5 size-4 shrink-0 text-gold" />
              <span className="min-w-0">{t('footer.builtFor')}</span>
            </p>
            <p>{t('safety.devnetOnly')}</p>
            <p>{t('safety.notAdvice')}</p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
              <Attribution />
              <a
                href="https://docs.solanapay.com"
                target="_blank"
                rel="noreferrer noopener"
                className="underline decoration-line underline-offset-2 hover:text-ink"
              >
                {t('footer.solanaPayDocs')}
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function SiteLayout() {
  const { t } = useT();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        {t('a11y.skip')}
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}

/**
 * Client-facing shell for the pay page and receipt: no freelancer navigation,
 * so a client only sees the bill and the safety banner.
 */
export function ClientShell({ children }: { children: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line/80 bg-paper/85">
        <div className="mx-auto flex max-w-2xl flex-wrap items-center gap-x-2.5 gap-y-1.5 px-4 py-3">
          <BrandMark size={30} />
          <span className="font-[family-name:var(--font-display)] text-[14px] font-bold text-ink">
            {t('brand.name')}
          </span>
          <LanguageToggle className="ml-auto" />
          {/* On a phone the warning gets its own line so nothing is clipped. */}
          <span className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-[#efd49a] bg-gold-soft px-2.5 py-1 text-[11px] font-semibold text-[#5f4206] sm:w-auto sm:justify-start">
            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-gold" />
            {t('safety.testNetwork')}
          </span>
        </div>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-t border-line px-4 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-1.5 text-xs text-muted">
          <p>{t('safety.notAdvice')}</p>
          <Attribution />
        </div>
      </footer>
    </div>
  );
}
