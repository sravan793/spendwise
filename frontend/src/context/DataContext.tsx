import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

/**
 * A simple "data version" counter. Any mutation (transaction, budget, category) calls
 * `invalidate()`, and every data hook that depends on `version` refetches - this is how
 * the dashboard charts update after a transaction is added, edited or deleted.
 */
interface DataState {
  version: number;
  invalidate: () => void;
}

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const [version, setVersion] = useState(0);
  const invalidate = useCallback(() => setVersion((v) => v + 1), []);
  const value = useMemo(() => ({ version, invalidate }), [version, invalidate]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useDataVersion(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useDataVersion must be used inside DataProvider');
  return ctx;
}
