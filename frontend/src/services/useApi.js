import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage } from './api';

/**
 * Load data from the API with loading + error state.
 *   const { data, loading, error, reload } = useApi(() => ticketsApi.list(params), [params]);
 */
export default function useApi(request, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(request, deps);

  const reload = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    load()
      .then((res) => { if (!cancelled) setData(res.data); })
      .catch((err) => { if (!cancelled) setError(getErrorMessage(err)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [load]);

  useEffect(() => reload(), [reload]);

  return { data, loading, error, reload, setData };
}
