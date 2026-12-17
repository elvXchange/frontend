export type Change = { resources?: string[]; auctionId?: string };
export type Snapshot<T = unknown> = {
  data?: T;
  error?: Error;
  loading: boolean;
  updatedAt: number;
};
type Options = { maxAge?: number; interval?: number };
type Entry = {
  path: string;
  snapshot: Snapshot;
  listeners: Map<() => void, Options>;
  pending?: Promise<unknown>;
  controller?: AbortController;
  timer?: ReturnType<typeof setTimeout>;
  eviction?: ReturnType<typeof setTimeout>;
  version: number;
  dirty: boolean;
  failures: number;
  retryAt: number;
  batchStart?: number;
  lastUsed: number;
};

export function resourceKey(path: string) {
  const url = new URL(path, 'https://resources.invalid');
  url.searchParams.sort();
  return url.pathname + url.search;
}

export function freshness(path: string) {
  if (
    path.startsWith('/operations/catalog/') ||
    path === '/operations/callers' ||
    path === '/workflow/insurers' ||
    path.startsWith('/files?')
  )
    return 300_000;
  if (path === '/auctions' || /^\/auctions\/[^/]+$/.test(path)) return 10_000;
  return 30_000;
}

export function matchesResource(path: string, resource: string) {
  if (resource.endsWith('$')) return path === resource.slice(0, -1);
  return (
    path === resource ||
    path.startsWith(resource + '/') ||
    path.startsWith(resource + '?')
  );
}

// Deliberately limited to JSON GET resources. Writes and binary downloads never enter this store.
export function createResourceStore(
  fetcher: (path: string, signal: AbortSignal) => Promise<unknown>,
) {
  const entries = new Map<string, Entry>();
  let epoch = 0,
    connected = false,
    hasConnected = false,
    mode = -1,
    available = true;
  const entry = (path: string) => {
    const key = resourceKey(path);
    let value = entries.get(key);
    if (!value) {
      value = {
        path: key,
        snapshot: { loading: false, updatedAt: 0 },
        listeners: new Map(),
        version: 0,
        dirty: true,
        failures: 0,
        retryAt: 0,
        lastUsed: Date.now(),
      };
      entries.set(key, value);
    }
    value.lastUsed = Date.now();
    return value;
  };
  const publish = (e: Entry, value: Snapshot) => {
    e.snapshot = value;
    for (const listener of e.listeners.keys()) listener();
  };
  const maxAge = (e: Entry) =>
    Math.min(
      freshness(e.path),
      ...[...e.listeners.values()].map((o) => o.maxAge ?? Infinity),
    );
  const live = (e: Entry) =>
    e.path === '/auctions' ||
    /^\/auctions\/[^/]+(?:\/participants)?$/.test(e.path);
  const cadence = (e: Entry) => {
    const explicit = [...e.listeners.values()]
      .map((o) => o.interval)
      .filter((n): n is number => n !== undefined);
    if (explicit.length) return Math.min(...explicit);
    if (mode === 0) return 0;
    if (
      (e.snapshot.data as { auction?: { status?: string } } | undefined)
        ?.auction?.status === 'CLOSED'
    )
      return 0;
    if (live(e)) return mode > 0 ? mode * 1000 : connected ? 60_000 : 10_000;
    return e.path.startsWith('/workflow/finance') ? 60_000 : 0;
  };
  function schedule(e: Entry, delay?: number) {
    clearTimeout(e.timer);
    if (!available || !e.listeners.size || e.pending) return;
    const interval = cadence(e);
    if (delay === undefined && !e.dirty && !interval) return;
    if (e.retryAt === Infinity) return;
    const due =
      delay ??
      (e.dirty
        ? 200
        : Math.max(0, e.snapshot.updatedAt + interval - Date.now()));
    e.timer = setTimeout(
      () => {
        e.batchStart = undefined;
        void read(e.path, true).catch(() => {});
      },
      Math.max(due, e.retryAt - Date.now()),
    );
  }
  function prune() {
    const inactive = [...entries.values()]
      .filter((e) => !e.listeners.size && !e.pending)
      .sort((a, b) => a.lastUsed - b.lastUsed);
    for (const e of inactive.slice(0, Math.max(0, inactive.length - 100)))
      remove(e);
  }
  function remove(e: Entry) {
    clearTimeout(e.timer);
    clearTimeout(e.eviction);
    e.controller?.abort();
    entries.delete(e.path);
  }
  async function read<T = unknown>(path: string, force = false): Promise<T> {
    const e = entry(path);
    if (e.pending) return e.pending as Promise<T>;
    if (
      !force &&
      !e.dirty &&
      e.snapshot.data !== undefined &&
      Date.now() - e.snapshot.updatedAt < maxAge(e)
    )
      return e.snapshot.data as T;
    clearTimeout(e.timer);
    const controller = new AbortController(),
      session = epoch,
      version = e.version;
    e.controller = controller;
    publish(e, { ...e.snapshot, loading: true, error: undefined });
    const task = Promise.resolve()
      .then(() => fetcher(e.path, controller.signal))
      .then((data) => {
        if (session !== epoch || controller.signal.aborted)
          throw new DOMException('Request cancelled.', 'AbortError');
        e.dirty = version !== e.version;
        e.failures = 0;
        e.retryAt = 0;
        publish(e, { data, loading: false, updatedAt: Date.now() });
        return data;
      })
      .catch((error: Error & { status?: number; retryAfter?: number }) => {
        if (session === epoch && !controller.signal.aborted) {
          const denied = error.status === 401 || error.status === 403;
          const retryable =
            !error.status || error.status === 429 || error.status >= 500;
          e.dirty = true;
          e.retryAt = retryable
            ? Date.now() +
              Math.max(
                error.retryAfter || 0,
                Math.min(60_000, 10_000 * 2 ** e.failures++),
              )
            : Infinity;
          publish(e, {
            ...e.snapshot,
            ...(denied ? { data: undefined, updatedAt: 0 } : {}),
            error,
            loading: false,
          });
        }
        throw error;
      })
      .finally(() => {
        if (e.pending !== task) return;
        e.pending = undefined;
        if (session !== epoch) return;
        if (controller.signal.aborted)
          publish(e, { ...e.snapshot, loading: false });
        schedule(e);
        if (!e.listeners.size) {
          clearTimeout(e.eviction);
          e.eviction = setTimeout(() => {
            if (!e.listeners.size) remove(e);
          }, 300_000);
          e.eviction.unref?.();
        }
        prune();
      });
    e.pending = task;
    return task as Promise<T>;
  }
  function invalidate(resources?: string[]) {
    for (const e of entries.values()) {
      if (resources && !resources.some((r) => matchesResource(e.path, r)))
        continue;
      e.version++;
      e.dirty = true;
      e.retryAt = 0;
      e.batchStart ??= Date.now();
      schedule(e, Math.min(200, Math.max(0, e.batchStart + 500 - Date.now())));
    }
  }
  function reconcile(force = false) {
    if (!available) return;
    for (const e of entries.values()) {
      if (!e.listeners.size) continue;
      if (force || e.dirty || Date.now() - e.snapshot.updatedAt >= maxAge(e))
        schedule(e, 0);
    }
  }
  return {
    read,
    seed(path: string, data: unknown) {
      const e = entry(path);
      e.controller?.abort();
      e.pending = undefined;
      e.version++;
      e.dirty = false;
      e.retryAt = 0;
      publish(e, { data, loading: false, updatedAt: Date.now() });
      schedule(e);
    },
    snapshot: <T = unknown>(path: string) =>
      entry(path).snapshot as Snapshot<T>,
    subscribe(path: string, listener: () => void, options: Options = {}) {
      const e = entry(path);
      clearTimeout(e.eviction);
      e.listeners.set(listener, options);
      if (
        available &&
        (e.dirty || Date.now() - e.snapshot.updatedAt >= maxAge(e))
      )
        schedule(e, 0);
      else schedule(e);
      return () => {
        e.listeners.delete(listener);
        queueMicrotask(() => {
          if (e.listeners.size) return;
          clearTimeout(e.timer);
          e.controller?.abort();
          e.eviction = setTimeout(() => {
            if (!e.listeners.size) remove(e);
          }, 300_000);
          e.eviction.unref?.();
        });
      };
    },
    invalidate,
    changed(change?: Change) {
      invalidate(
        change?.resources ??
          (change?.auctionId
            ? [
                '/auctions/' + change.auctionId,
                '/auctions$',
                '/workflow/lots',
                '/workflow/finance',
              ]
            : undefined),
      );
    },
    reconcile,
    refreshInvalidated() {
      for (const e of entries.values()) if (e.dirty) schedule(e);
    },
    refreshActive() {
      invalidate(
        [...entries.values()]
          .filter((e) => e.listeners.size && e.path !== '/auth/me')
          .map((e) => e.path + '$'),
      );
    },
    setAvailable(value: boolean) {
      available = value;
      if (value) reconcile();
      else for (const e of entries.values()) clearTimeout(e.timer);
    },
    setConnected(value: boolean) {
      const reconnect = value && !connected;
      connected = value;
      for (const e of entries.values()) schedule(e);
      if (reconnect) {
        if (hasConnected) invalidate();
        else reconcile();
        hasConnected = true;
      }
    },
    setMode(value: number) {
      mode = value;
      for (const e of entries.values()) schedule(e);
    },
    clear() {
      epoch++;
      hasConnected = false;
      for (const e of entries.values()) {
        clearTimeout(e.timer);
        clearTimeout(e.eviction);
        e.controller?.abort();
        e.pending = undefined;
        e.version++;
        e.dirty = true;
        e.retryAt = 0;
        publish(e, { loading: false, updatedAt: 0 });
        schedule(e, 200);
      }
      for (const e of entries.values())
        if (!e.listeners.size) entries.delete(e.path);
    },
  };
}
