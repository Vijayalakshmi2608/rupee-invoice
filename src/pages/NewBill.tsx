import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BillPaper } from '../components/BillPaper';
import { InfoIcon, LockIcon, PlusIcon } from '../components/Icons';
import {
  Banner,
  Button,
  ButtonLink,
  Card,
  Field,
  PageHeader,
  inputClass,
} from '../components/ui';
import type { Bill } from '../lib/bills';
import {
  addDaysISO,
  formatINR,
  parseRupeesToPaise,
  todayISO,
} from '../lib/money';
import { useBills } from '../lib/store';
import { ApiError } from '../lib/api';
import { useT } from '../lib/i18n';
import type { MessageKey } from '../lib/i18n';
import { VolatilityShield } from '../components/VolatilityShield';
import { validateWalletAddress } from '../lib/wallet';
import type { WalletCheck } from '../lib/wallet';

const walletErrorKeys = {
  empty: 'walletErr.empty',
  seed_phrase: 'walletErr.seed_phrase',
  private_key: 'walletErr.private_key',
  base58_charset: 'walletErr.base58_charset',
  not_32_bytes: 'walletErr.not_32_bytes',
} as const satisfies Record<
  Exclude<WalletCheck, { ok: true }>['reason'],
  MessageKey
>;

interface DraftItem {
  key: string;
  description: string;
  quantity: string;
  rate: string;
}

function newDraftItem(): DraftItem {
  return { key: crypto.randomUUID(), description: '', quantity: '1', rate: '' };
}

function itemPaise(item: DraftItem): number {
  const rate = parseRupeesToPaise(item.rate);
  const quantity = Number.parseInt(item.quantity, 10);
  if (rate === null || !Number.isFinite(quantity) || quantity <= 0) return 0;
  return rate * quantity;
}

export function NewBill() {
  const { t } = useT();
  const navigate = useNavigate();
  const { createBill, bills } = useBills();

  const [clientName, setClientName] = useState('');
  const [clientNote, setClientNote] = useState('');
  const [dueDate, setDueDate] = useState(addDaysISO(14));
  const [wallet, setWallet] = useState('');
  const [walletTouched, setWalletTouched] = useState(false);
  const [items, setItems] = useState<DraftItem[]>([newDraftItem()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  // Optional price buffer in basis points; 0 means the bill is quoted as written.
  const [bufferBps, setBufferBps] = useState(0);

  const totalPaise = useMemo(
    () => items.reduce((total, item) => total + itemPaise(item), 0),
    [items],
  );

  const walletCheck = useMemo(() => validateWalletAddress(wallet), [wallet]);
  const walletError =
    walletTouched && !walletCheck.ok
      ? t(walletErrorKeys[walletCheck.reason])
      : undefined;

  function describeSaveError(error: unknown): string {
    if (error instanceof ApiError) {
      if (error.code === 'signing_not_configured') {
        return t('newBill.signingMissing');
      }
      return error.message;
    }
    return t('newBill.genericSaveError');
  }

  const draft: Bill = {
    id: 'draft',
    number: 'RI-DRAFT',
    clientName: clientName.trim() || t('newBill.yourClient'),
    clientNote: clientNote.trim(),
    items: items
      .filter((item) => item.description.trim() !== '')
      .map((item) => ({
        id: item.key,
        description: item.description.trim(),
        quantity: Number.parseInt(item.quantity, 10) || 0,
        unitPaise: parseRupeesToPaise(item.rate) ?? 0,
      })),
    totalPaise,
    bufferBps,
    createdAt: new Date().toISOString(),
    dueDate,
    receiveWallet: wallet,
    reference: '',
    linkToken: null,
    isDemo: false,
    payment: null,
    exception: null,
  };

  function updateItem(key: string, patch: Partial<DraftItem>) {
    setItems((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const nextErrors: Record<string, string> = {};

    if (clientName.trim() === '') {
      nextErrors.clientName = t('newBill.clientNameError');
    }

    const validItems = items
      .map((item) => ({
        item,
        paise: itemPaise(item),
      }))
      .filter(({ item }) => item.description.trim() !== '');

    if (validItems.length === 0) {
      nextErrors.items = t('newBill.itemsError');
    } else if (validItems.some(({ paise }) => paise <= 0)) {
      nextErrors.items = t('newBill.itemsAmountError');
    }

    if (dueDate === '' || !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      nextErrors.dueDate = t('newBill.dueDateError');
    }

    if (!walletCheck.ok) {
      nextErrors.wallet = t(walletErrorKeys[walletCheck.reason]);
      setWalletTouched(true);
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      document.getElementById('bill-form')?.scrollIntoView({ block: 'start' });
      return;
    }

    setSaving(true);
    try {
      const bill = await createBill({
        clientName,
        clientNote,
        items: validItems.map(({ item }) => ({
          id: item.key,
          description: item.description.trim(),
          quantity: Number.parseInt(item.quantity, 10),
          unitPaise: parseRupeesToPaise(item.rate) as number,
        })),
        dueDate,
        receiveWallet: walletCheck.ok ? walletCheck.address : '',
        bufferBps,
      });

      navigate('/dashboard', { state: { created: bill.number } });
    } catch (error) {
      setErrors({ form: describeSaveError(error) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        eyebrow={t('newBill.eyebrow')}
        title={t('newBill.title')}
        subtitle={t('newBill.subtitle')}
        actions={
          <ButtonLink to="/dashboard" variant="secondary">
            {t('pay.backDashboard')}
          </ButtonLink>
        }
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <form id="bill-form" onSubmit={handleSubmit} noValidate className="space-y-4">
          {errors.form ? (
            <Banner tone="danger" title={t('newBill.saveErrorTitle')}>
              {errors.form}
            </Banner>
          ) : Object.keys(errors).length > 0 ? (
            <Banner tone="danger" title={t('newBill.checkFieldsTitle')}>
              {t('newBill.checkFieldsBody')}
            </Banner>
          ) : null}

          <Card className="space-y-4 p-5">
            <Field
              label={t('newBill.clientName')}
              htmlFor="clientName"
              error={errors.clientName}
            >
              <input
                id="clientName"
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                placeholder="Aarthi Design Co."
                autoComplete="organization"
                className={inputClass}
                aria-invalid={errors.clientName ? true : undefined}
                aria-describedby={errors.clientName ? 'clientName-error' : undefined}
              />
            </Field>

            <Field
              label={t('newBill.clientNote')}
              htmlFor="clientNote"
              optional
              hint={t('newBill.clientNoteHint')}
            >
              <input
                id="clientNote"
                value={clientNote}
                onChange={(event) => setClientNote(event.target.value)}
                placeholder="Logo refresh + brand guide"
                className={inputClass}
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                label={t('newBill.dueDate')}
                htmlFor="dueDate"
                error={errors.dueDate}
                hint={t('newBill.dueDateHint')}
              >
                <input
                  id="dueDate"
                  type="date"
                  value={dueDate}
                  min={todayISO()}
                  onChange={(event) => setDueDate(event.target.value)}
                  className={inputClass}
                  aria-invalid={errors.dueDate ? true : undefined}
                />
              </Field>

              <Field
                label={t('newBill.billNumber')}
                htmlFor="billNumber"
                hint={t('newBill.billNumberHint')}
              >
                <input
                  id="billNumber"
                  value={`RI-26-${String(bills.length + 1).padStart(3, '0')}`}
                  readOnly
                  className={`${inputClass} bg-[#f7f3ea] text-muted`}
                />
              </Field>
            </div>
          </Card>

          <Card className="space-y-4 p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-[family-name:var(--font-display)] text-[15px] font-bold text-ink">
                {t('newBill.lineItems')}
              </h2>
              <Button
                variant="ghost"
                className="min-h-10 px-2 text-[13px]"
                onClick={() => setItems((current) => [...current, newDraftItem()])}
                disabled={items.length >= 8}
              >
                <PlusIcon className="size-4" />
                {t('newBill.addItem')}
              </Button>
            </div>

            {items.map((item, index) => {
              const paise = itemPaise(item);
              return (
                <div
                  key={item.key}
                  className="rounded-xl border border-line bg-[#fdfcf8] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-[0.12em] text-muted uppercase">
                      {t('newBill.itemN', { n: index + 1 })}
                    </span>
                    {items.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setItems((current) =>
                            current.filter((entry) => entry.key !== item.key),
                          )
                        }
                        className="min-h-9 rounded-lg px-2 text-[12px] font-semibold text-danger hover:bg-danger-soft"
                        aria-label={t('newBill.removeAria', { n: index + 1 })}
                      >
                        {t('newBill.remove')}
                      </button>
                    ) : null}
                  </div>

                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-[1fr_4.5rem_7rem]">
                    <div className="col-span-2 sm:col-span-1">
                      <label htmlFor={`desc-${item.key}`} className="sr-only">
                        {t('newBill.descAria', { n: index + 1 })}
                      </label>
                      <input
                        id={`desc-${item.key}`}
                        value={item.description}
                        onChange={(event) =>
                          updateItem(item.key, { description: event.target.value })
                        }
                        placeholder="Logo refresh, 3 routes"
                        className={inputClass}
                        aria-invalid={errors.items ? true : undefined}
                      />
                    </div>
                    <div>
                      <label htmlFor={`qty-${item.key}`} className="sr-only">
                        {t('newBill.qtyAria', { n: index + 1 })}
                      </label>
                      <input
                        id={`qty-${item.key}`}
                        value={item.quantity}
                        onChange={(event) =>
                          updateItem(item.key, { quantity: event.target.value })
                        }
                        inputMode="numeric"
                        pattern="[0-9]*"
                        placeholder="1"
                        className={`${inputClass} num text-center`}
                      />
                    </div>
                    <div className="relative">
                      <label htmlFor={`rate-${item.key}`} className="sr-only">
                        {t('newBill.rateAria', { n: index + 1 })}
                      </label>
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted"
                      >
                        ₹
                      </span>
                      <input
                        id={`rate-${item.key}`}
                        value={item.rate}
                        onChange={(event) =>
                          updateItem(item.key, { rate: event.target.value })
                        }
                        inputMode="decimal"
                        placeholder="1,250"
                        className={`${inputClass} num pl-7 text-right`}
                      />
                    </div>
                  </div>
                  <p className="num mt-1.5 text-right text-[11.5px] text-muted">
                    {paise > 0 ? formatINR(paise) : '₹0'}
                  </p>
                </div>
              );
            })}

            {errors.items ? (
              <p role="alert" className="text-sm text-danger">
                {errors.items}
              </p>
            ) : null}
          </Card>

          <Card className="space-y-4 p-5">
            <Field
              label={t('newBill.wallet')}
              htmlFor="wallet"
              error={errors.wallet ?? walletError}
              hint={t('newBill.walletHint')}
            >
              <input
                id="wallet"
                value={wallet}
                onChange={(event) => {
                  setWallet(event.target.value);
                  if (errors.wallet) {
                    setErrors(({ wallet: _removed, ...rest }) => rest);
                  }
                }}
                onBlur={() => setWalletTouched(true)}
                placeholder="e.g. 4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className={`${inputClass} num font-[family-name:var(--font-sans)]`}
                aria-invalid={
                  (errors.wallet ?? walletError) ? true : undefined
                }
                aria-describedby={
                  (errors.wallet ?? walletError) ? 'wallet-error' : 'wallet-hint'
                }
              />
            </Field>

            {wallet.trim() !== '' && walletCheck.ok ? (
              <p className="flex items-center gap-1.5 text-[12.5px] font-medium text-primary">
                <LockIcon className="size-4" />
                {t('newBill.walletValid')}
              </p>
            ) : null}

            <Banner tone="quiet" title={t('newBill.walletBannerTitle')}>
              {t('newBill.walletBannerBody')}
            </Banner>
          </Card>

          <VolatilityShield
            totalPaise={totalPaise}
            bufferBps={bufferBps}
            onBufferChange={setBufferBps}
          />

          <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[12px] font-semibold text-muted">
                {t('newBill.totalDue')}
              </p>
              <p className="num text-[28px] leading-tight font-bold text-ink">
                {formatINR(totalPaise)}
              </p>
            </div>
            <Button type="submit" className="sm:min-w-44" disabled={saving}>
              {saving ? t('newBill.saving') : t('newBill.save')}
            </Button>
          </Card>
        </form>

        <aside className="lg:sticky lg:top-20">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-muted">
              {t('newBill.preview')}
            </h2>
            <span className="flex items-center gap-1 text-[11.5px] text-muted">
              <InfoIcon className="size-3.5" />
              {t('newBill.notShared')}
            </span>
          </div>
          <BillPaper bill={draft} />
          <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
            {t('newBill.previewNote')}
          </p>
        </aside>
      </div>
    </div>
  );
}
