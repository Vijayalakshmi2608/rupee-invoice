import { useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { BrandMark, LanguageToggle } from '../components/Layout';
import { ExternalLinkIcon, GlobeIcon, LockIcon, ReceiptIcon } from '../components/Icons';
import {
  Attribution,
  Banner,
  Button,
  Card,
  PageHeader,
} from '../components/ui';
import { exportBillsJson, parseBackup } from '../lib/backup';
import type { BackupError } from '../lib/backup';
import { useT } from '../lib/i18n';
import type { MessageKey } from '../lib/i18n';
import { todayISO } from '../lib/money';
import { useBills } from '../lib/store';

const BACKUP_ERROR_KEYS: Record<BackupError, MessageKey> = {
  invalid_json: 'settings.backupInvalidJson',
  not_backup: 'settings.backupForeign',
  version: 'settings.backupVersion',
  no_bills: 'settings.backupNoBills',
};

export function Settings() {
  const { t } = useT();
  const { bills, importBills, storage } = useBills();
  const fileInput = useRef<HTMLInputElement>(null);
  const [backup, setBackup] = useState<{
    tone: 'success' | 'danger';
    message: string;
  } | null>(null);

  const plural = (one: MessageKey, many: MessageKey, count: number) =>
    t(count === 1 ? one : many, { count });

  function handleExport() {
    try {
      const blob = new Blob([exportBillsJson(bills)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `rupee-invoice-backup-${todayISO()}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      // Revoking in the same tick can cancel the download before it starts.
      setTimeout(() => URL.revokeObjectURL(url), 1_000);
      setBackup({
        tone: 'success',
        message: plural('settings.exported', 'settings.exportedPlural', bills.length),
      });
    } catch {
      setBackup({
        tone: 'danger',
        message: t('settings.exportBlocked'),
      });
    }
  }

  async function handleImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const parsed = parseBackup(await file.text());
    if ('error' in parsed) {
      setBackup({ tone: 'danger', message: t(BACKUP_ERROR_KEYS[parsed.error]) });
      return;
    }
    if (parsed.bills.length === 0) {
      setBackup({ tone: 'danger', message: t('settings.importNoValid') });
      return;
    }

    const written = await importBills(parsed.bills);
    if (written < parsed.bills.length) {
      setBackup({
        tone: 'danger',
        message:
          written === 0
            ? t('settings.importFailed')
            : t('settings.importIncomplete', { count: written }),
      });
      return;
    }
    setBackup({
      tone: 'success',
      message:
        plural('settings.imported', 'settings.importedPlural', written) +
        (parsed.skipped > 0
          ? plural('settings.skipped', 'settings.skippedPlural', parsed.skipped)
          : '') +
        '.',
    });
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow={t('settings.eyebrow')}
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
      />

      <Card className="mt-6 p-5">
        <h2 className="font-[family-name:var(--font-display)] text-[16px] font-bold text-ink">
          {t('settings.appTitle')}
        </h2>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 gap-3">
            <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
              <GlobeIcon className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-ink">
                {t('settings.languageTitle')}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-muted">
                {t('settings.languageBody')}
              </p>
            </div>
          </div>
          <LanguageToggle className="sm:mt-1" />
        </div>
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="flex items-center gap-2 font-[family-name:var(--font-display)] text-[16px] font-bold text-ink">
          <ReceiptIcon className="size-4 text-primary" />
          {t('settings.backupTitle')}
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          {t('settings.backupBody')}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            className="min-h-11 px-3 text-[13px]"
            onClick={handleExport}
            disabled={storage === 'unavailable'}
          >
            {t('settings.export')}
          </Button>
          <Button
            variant="secondary"
            className="min-h-11 px-3 text-[13px]"
            onClick={() => fileInput.current?.click()}
            disabled={storage === 'unavailable'}
          >
            {t('settings.import')}
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label={t('settings.importLabel')}
            onChange={(event) => void handleImport(event)}
          />
        </div>
        <p className="mt-2 text-[11.5px] text-muted">
          {plural('settings.billCount', 'settings.billCountPlural', bills.length)}
        </p>
        {backup ? (
          <p
            role="status"
            className={`mt-2 text-[12.5px] font-medium ${
              backup.tone === 'success' ? 'text-primary' : 'text-danger'
            }`}
          >
            {backup.message}
          </p>
        ) : null}
      </Card>

      <Card className="mt-4 p-5">
        <div className="flex items-start gap-3">
          <BrandMark size={38} />
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-[16px] font-bold text-ink">
              {t('settings.aboutTitle')}
            </h2>
            <p className="mt-1 text-[13.5px] leading-relaxed text-muted">
              {t('settings.aboutBody')}
            </p>
          </div>
        </div>

        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('settings.version')}
            </dt>
            <dd className="num mt-0.5 text-[13.5px] font-semibold text-ink">
              {t('settings.versionValue')}
            </dd>
          </div>
          <div className="rounded-xl border border-line bg-[#fdfcf8] px-3.5 py-3">
            <dt className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
              {t('settings.storage')}
            </dt>
            <dd className="mt-0.5 text-[13.5px] font-semibold text-ink">
              {t('settings.storageValue')}
            </dd>
          </div>
        </dl>

        <ul className="mt-4 space-y-2 text-[13px] leading-relaxed text-muted">
          <li className="flex gap-2">
            <LockIcon className="mt-0.5 size-4 shrink-0 text-primary" />
            {t('settings.noSeed')}
          </li>
          <li className="flex gap-2">
            <LockIcon className="mt-0.5 size-4 shrink-0 text-primary" />
            {t('settings.notEncrypted')}
          </li>
        </ul>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line/70 pt-4">
          <Attribution />
          <a
            href="https://docs.solanapay.com"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-xs text-muted underline decoration-line underline-offset-2 hover:text-ink"
          >
            {t('footer.solanaPayDocs')}
            <ExternalLinkIcon className="size-3" />
          </a>
          <a
            href="https://explorer.solana.com/?cluster=devnet"
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1 text-xs text-muted underline decoration-line underline-offset-2 hover:text-ink"
          >
            {t('settings.explorer')}
            <ExternalLinkIcon className="size-3" />
          </a>
        </div>
      </Card>

      <Banner tone="warning" className="mt-4" title={t('safety.testNetwork')}>
        {t('settings.testBanner')}
      </Banner>
    </div>
  );
}
