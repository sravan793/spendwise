import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { errorMessage } from '@/services/api';
import { useDataVersion } from '@/context/DataContext';
import { useToast } from '@/context/ToastContext';

interface ApiState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * Fetch data, refetching when `deps` change or when any mutation bumps the global data version.
 * Responses from stale requests are ignored.
 */
export function useApi<T>(fetcher: () => Promise<T>, deps: DependencyList): ApiState<T> {
  const { version } = useDataVersion();
  const toast = useToast();
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    setLoading(true);
    fetcher()
      .then((d) => {
        if (id !== requestId.current) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (id !== requestId.current) return;
        const msg = errorMessage(e, 'Failed to load data');
        setError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (id === requestId.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, loading, error, reload };
}
