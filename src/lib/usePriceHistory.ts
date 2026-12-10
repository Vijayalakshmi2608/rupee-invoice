import { useEffect, useState } from 'react';
import type { HistoryAsset, PriceHistory } from '../../shared/history';
import { fetchPriceHistory } from './api';

export type HistoryState =
  | { status: 'loading'; history: null }
  | { status: 'ready'; history: PriceHistory }
  | { status: 'missing'; history: null };

/**
 * INR history for one asset.
 *
 * The request itself is shared and cached for 60 seconds, so several screens
 * (a receipt, the dashboard rows, the bill form) ask once. That is why the
 * shared request is not aborted here: one screen unmounting must not fail the
 * fetch the others are waiting on. State updates stop on unmount instead.
 */
export function usePriceHistory(
  asset: HistoryAsset | null,
  days = 7,
): HistoryState {
  const [state, setState] = useState<HistoryState>({
    status: 'loading',
    history: null,
  });

  useEffect(() => {
    if (!asset) {
      setState({ status: 'missing', history: null });
      return;
    }

    let active = true;
    setState({ status: 'loading', history: null });

    fetchPriceHistory(asset, days)
      .then((history) => {
        if (active) setState({ status: 'ready', history });
      })
      .catch(() => {
        if (active) setState({ status: 'missing', history: null });
      });

    return () => {
      active = false;
    };
  }, [asset, days]);

  return state;
}
