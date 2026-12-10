import { useState } from 'react';
import type { ReactNode } from 'react';
import { ClientProvider } from '@solana/react';
import {
  useConnect,
  useConnectedWallet,
  useDisconnect,
  useIsWalletReady,
  useWalletStatus,
  useWallets,
} from '@solana/kit-plugin-wallet/react';
import { walletClient } from '../lib/solana-client';
import { useT } from '../lib/i18n';
import { Button } from './ui';
import { WalletIcon } from './Icons';

export function WalletProvider({ children }: { children: ReactNode }) {
  return <ClientProvider client={walletClient}>{children}</ClientProvider>;
}

function short(address: string): string {
  return `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/**
 * Wallet Standard connection. The wallet is discovered by the browser; this
 * component never sees a key, only the account it is given permission to use.
 */
export function WalletConnect() {
  const { t } = useT();
  const client = walletClient;
  const status = useWalletStatus(client);
  const ready = useIsWalletReady(client);
  const wallets = useWallets(client);
  const connect = useConnect(client);
  const disconnect = useDisconnect(client);
  const connected = useConnectedWallet(client);
  const [error, setError] = useState<string | null>(null);

  if (!ready || status === 'pending') {
    return (
      <p className="text-[12.5px] text-muted" role="status">
        {t('wallet.looking')}
      </p>
    );
  }

  if (connected) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#bcdccf] bg-primary-soft px-3 py-1.5 text-[12.5px] font-semibold text-primary-dark">
          <WalletIcon className="size-4" />
          <span className="num">{short(connected.account.address)}</span>
        </span>
        <Button
          variant="ghost"
          className="min-h-10 px-2 text-[12.5px]"
          onClick={() => {
            void disconnect.dispatch();
          }}
        >
          {t('wallet.disconnect')}
        </Button>
      </div>
    );
  }

  if (wallets.length === 0) {
    return (
      <div className="text-[12.5px] leading-relaxed text-muted">
        <p className="font-semibold text-ink">{t('wallet.noWalletTitle')}</p>
        <p className="mt-1">{t('wallet.noWalletBody')}</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {wallets.map((wallet) => (
          <Button
            key={wallet.name}
            variant="secondary"
            className="min-h-11 px-3 text-[13px]"
            onClick={() => {
              setError(null);
              try {
                void connect.dispatch(wallet);
              } catch {
                setError(t('wallet.refused'));
              }
            }}
          >
            <WalletIcon className="size-4" />
            {t('wallet.connect', { name: wallet.name })}
          </Button>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-[12.5px] text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
