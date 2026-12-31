import { useCallback, useEffect, useState } from 'react';
import { getRequestErrorMessage } from '../services/automations-api';

export interface RequestState<T> {
  loading: boolean;
  /** Kept while a new request runs, so the view does not empty on every reload. */
  data: T | null;
  error: string | null;
  reload: () => void;
}

/** Runs the request on mount and when the dependencies change, and drops outdated replies. */
export function useRequest<T>(
  request: () => Promise<T>,
  dependencies: unknown[],
  delayMs = 0,
): RequestState<T> {
  const [reloads, setReloads] = useState(0);
  const [state, setState] = useState<Omit<RequestState<T>, 'reload'>>({
    loading: true,
    data: null,
    error: null,
  });

  useEffect(() => {
    let current = true;
    setState(previous => ({ ...previous, loading: true, error: null }));
    const run = () =>
      request()
        .then(data => {
          if (current) {
            setState({ loading: false, data, error: null });
          }
        })
        .catch(error => {
          if (current) {
            setState({
              loading: false,
              data: null,
              error: getRequestErrorMessage(error),
            });
          }
        });
    const timer = setTimeout(run, delayMs);
    return () => {
      current = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...dependencies, reloads]);

  const reload = useCallback(() => setReloads(count => count + 1), []);
  return { ...state, reload };
}
