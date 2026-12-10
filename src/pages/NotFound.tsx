import { EmptyState, ButtonLink } from '../components/ui';
import { ReceiptIcon } from '../components/Icons';
import { useT } from '../lib/i18n';

export function NotFound() {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <EmptyState
        icon={<ReceiptIcon className="size-5" />}
        title={t('notFound.title')}
        action={
          <ButtonLink to="/dashboard" variant="secondary">
            {t('notFound.action')}
          </ButtonLink>
        }
      >
        {t('notFound.body')}
      </EmptyState>
    </div>
  );
}
