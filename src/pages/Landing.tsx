import { Link } from 'react-router-dom';
import { BillPaper } from '../components/BillPaper';
import {
  ArrowRightIcon,
  LockIcon,
  ReceiptIcon,
  ShieldAlertIcon,
  SparkleIcon,
  WalletIcon,
} from '../components/Icons';
import { Attribution, Banner, ButtonLink, Card } from '../components/ui';
import { demoBills } from '../lib/bills';
import { useT } from '../lib/i18n';

export function Landing() {
  const { t } = useT();
  const sample = demoBills()[0];
  if (!sample) throw new Error('Sample bill missing');

  const steps = [
    { title: t('landing.step1Title'), body: t('landing.step1Body') },
    { title: t('landing.step2Title'), body: t('landing.step2Body') },
    { title: t('landing.step3Title'), body: t('landing.step3Body') },
  ];

  const checks = [
    {
      icon: <LockIcon className="size-5" />,
      title: t('landing.check1Title'),
      body: t('landing.check1Body'),
    },
    {
      icon: <WalletIcon className="size-5" />,
      title: t('landing.check2Title'),
      body: t('landing.check2Body'),
    },
    {
      icon: <ShieldAlertIcon className="size-5" />,
      title: t('landing.check3Title'),
      body: t('landing.check3Body'),
    },
  ];

  return (
    <div className="paper-bg">
      <section className="mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 lg:pt-16">
        <div className="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
          <div>
            <p className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card/80 px-3 py-1.5 text-[11.5px] font-semibold tracking-wide text-muted">
              <SparkleIcon className="size-3.5 text-gold" />
              {t('landing.badge')}
            </p>

            <h1 className="mt-5 font-[family-name:var(--font-display)] text-[38px] leading-[1.02] font-extrabold tracking-tight text-ink sm:text-[48px] lg:text-[54px]">
              {t('landing.titleA')}
              <br />
              <span className="relative inline-block text-primary">
                {t('landing.titleB')}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 300 12"
                  preserveAspectRatio="none"
                  className="absolute -bottom-1.5 left-0 h-2 w-full text-gold"
                >
                  <path
                    d="M2 7c40-4 88-5 148-4 48 1 96 3 148 5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
            </h1>

            <p className="mt-6 max-w-lg text-[16.5px] leading-relaxed text-muted">
              {t('landing.intro')}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ButtonLink to="/new">
                {t('landing.createBill')}
                <ArrowRightIcon className="size-4" />
              </ButtonLink>
              <ButtonLink to="/dashboard?demo=1" variant="secondary">
                {t('landing.judgeDemo')}
              </ButtonLink>
            </div>

            <p className="mt-4 flex items-center gap-2 text-[13px] text-muted">
              <LockIcon className="size-4" />
              {t('landing.noSignup')}
            </p>
          </div>

          <div>
            <BillPaper bill={sample} sample />
            <p className="mt-3 flex items-center justify-between gap-3 text-[11.5px] text-muted">
              <span>{t('landing.sampleNote')}</span>
              <Attribution />
            </p>
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-card/60">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
          <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold text-ink">
            {t('landing.stepsTitle')}
          </h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title}>
                <Card className="h-full p-5">
                  <span
                    aria-hidden="true"
                    className="num inline-flex size-8 items-center justify-center rounded-full bg-primary-soft text-sm font-bold text-primary-dark"
                  >
                    {index + 1}
                  </span>
                  <h3 className="mt-3 text-[15px] font-bold text-ink">{step.title}</h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">
                    {step.body}
                  </p>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-14">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-[22px] font-bold text-ink">
              {t('landing.checksTitle')}
            </h2>
            <p className="mt-2 max-w-md text-[14.5px] leading-relaxed text-muted">
              {t('landing.checksBody')}
            </p>
            <Banner tone="quiet" className="mt-5" title={t('landing.devnetTitle')}>
              {t('landing.devnetBody')}
            </Banner>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            {checks.map((check) => (
              <li key={check.title}>
                <Card className="flex gap-3.5 p-4">
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    {check.icon}
                  </span>
                  <div>
                    <h3 className="text-[14px] font-bold text-ink">{check.title}</h3>
                    <p className="mt-1 text-[13px] leading-relaxed text-muted">
                      {check.body}
                    </p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
        <Card className="flex flex-col items-start justify-between gap-4 bg-primary p-6 text-white sm:flex-row sm:items-center">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-[20px] font-bold">
              {t('landing.ctaTitle')}
            </h2>
            <p className="mt-1 text-[13.5px] text-white/80">{t('landing.ctaBody')}</p>
          </div>
          <Link
            to="/new"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-[15px] font-semibold text-primary-dark transition-colors hover:bg-[#f3f7f5]"
          >
            <ReceiptIcon className="size-4" />
            {t('landing.ctaButton')}
          </Link>
        </Card>
      </section>
    </div>
  );
}
