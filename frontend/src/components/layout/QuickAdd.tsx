import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { TransactionForm } from '@/components/transactions/TransactionForm';
import type { Transaction, TxType } from '@/types';

interface QuickAddState {
  openNew: (type?: TxType) => void;
  openEdit: (tx: Transaction) => void;
}

const QuickAddContext = createContext<QuickAddState | null>(null);

/** One shared transaction dialog for the whole app (quick actions, FAB, lists). */
export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<TxType>('expense');
  const [editing, setEditing] = useState<Transaction | null>(null);

  const openNew = useCallback((t: TxType = 'expense') => {
    setEditing(null);
    setType(t);
    setOpen(true);
  }, []);
  const openEdit = useCallback((tx: Transaction) => {
    setEditing(tx);
    setOpen(true);
  }, []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <QuickAddContext.Provider value={{ openNew, openEdit }}>
      {children}
      <TransactionForm open={open} onClose={close} transaction={editing} defaultType={type} />
    </QuickAddContext.Provider>
  );
}

export function useQuickAdd(): QuickAddState {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used inside QuickAddProvider');
  return ctx;
}
