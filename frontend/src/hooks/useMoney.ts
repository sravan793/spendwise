import { useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { formatMoney } from '@/lib/format';
import type { Currency } from '@/types';

/** Formatter bound to the signed-in user's preferred currency. */
export function useMoney() {
  const { user } = useAuth();
  const currency: Currency = user?.currency ?? 'INR';
  const fmt = useCallback(
    (amount: number, opts?: { compact?: boolean; sign?: boolean }) => formatMoney(amount, currency, opts),
    [currency],
  );
  return { fmt, currency };
}
