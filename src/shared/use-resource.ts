import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { resources } from './api';
import type { Snapshot } from './resources';

const empty: Snapshot = { loading: false, updatedAt: 0 };
export function useResource<T>(
  path: string | null,
  options: { maxAge?: number; interval?: number } = {},
) {
  const { maxAge, interval } = options;
  const subscribe = useCallback(
    (listener: () => void) =>
      path
        ? resources.subscribe(path, listener, { maxAge, interval })
        : () => {},
    [path, maxAge, interval],
  );
  const snapshot = useCallback(
    () => (path ? resources.snapshot<T>(path) : (empty as Snapshot<T>)),
    [path],
  );
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

// Bridge existing controlled forms to resource subscriptions without resetting edited fields on render.
export function useResourceEffect<T>(
  path: string | null,
  receive: (data: T) => void,
  fail: (error: Error) => void,
  options: { maxAge?: number; interval?: number; reset?: () => void } = {},
) {
  const callbacks = useRef({ receive, fail, reset: options.reset });
  callbacks.current = { receive, fail, reset: options.reset };
  const snapshot = useResource<T>(path, options);
  useEffect(() => {
    if (snapshot.data !== undefined) callbacks.current.receive(snapshot.data);
    else callbacks.current.reset?.();
  }, [path, snapshot.data, snapshot.updatedAt]);
  useEffect(() => {
    if (snapshot.error) callbacks.current.fail(snapshot.error);
  }, [snapshot.error]);
  return {
    ...snapshot,
    loading:
      !!path &&
      (snapshot.loading || (snapshot.data === undefined && !snapshot.error)),
  };
}

export function useResourceLifecycle() {
  useEffect(() => {
    const visibility = () =>
      resources.setAvailable(
        document.visibilityState !== 'hidden' && navigator.onLine,
      );
    const focus = () => {
      visibility();
      resources.reconcile();
    };
    visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('online', focus);
    window.addEventListener('offline', visibility);
    window.addEventListener('focus', focus);
    return () => {
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('online', focus);
      window.removeEventListener('offline', visibility);
      window.removeEventListener('focus', focus);
    };
  }, []);
}
