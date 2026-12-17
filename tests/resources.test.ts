import assert from 'node:assert/strict';
import test from 'node:test';
import { createResourceStore, matchesResource } from '../src/shared/resources';
import { mutationResources } from '../src/shared/resource-changes';

const flush = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};

test('matching distinguishes a list from its details and normalizes GET parameters', async () => {
  let calls = 0;
  const store = createResourceStore(async () => ({ calls: ++calls }));
  const [a, b] = await Promise.all([
    store.read('/files?owner=lot&id=1'),
    store.read('/files?id=1&owner=lot'),
  ]);
  assert.equal(a, b);
  assert.equal(calls, 1);
  assert.equal(matchesResource('/auctions/one', '/auctions$'), false);
  assert.equal(
    matchesResource('/auctions/one/participants', '/auctions/one'),
    true,
  );
  store.clear();
});

test('an unrelated failure does not block a successful resource and denied data is evicted', async () => {
  let deny = false;
  const store = createResourceStore(async (path) => {
    if (path === '/users' && deny)
      throw Object.assign(new Error('Denied'), { status: 403 });
    return { path };
  });
  await store.read('/users');
  deny = true;
  const results = await Promise.allSettled([
    store.read('/users', true),
    store.read('/auctions/one'),
  ]);
  assert.equal(results[0].status, 'rejected');
  assert.equal(results[1].status, 'fulfilled');
  assert.equal(store.snapshot('/users').data, undefined);
  store.clear();
});

test('logout rejects an old request even if the transport ignores cancellation', async () => {
  let resolve!: (value: unknown) => void;
  const store = createResourceStore(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const old = store.read('/users');
  await flush();
  store.clear();
  resolve(['private']);
  await assert.rejects(old, { name: 'AbortError' });
  assert.equal(store.snapshot('/users').data, undefined);
  store.clear();
});

test('Strict Mode cleanup retains a request with a new consumer; last departure cancels it', async () => {
  let signal!: AbortSignal;
  const store = createResourceStore(async (_path, next) => {
    signal = next;
    return new Promise(() => {});
  });
  const first = store.subscribe('/users', () => {});
  void store.read('/users');
  await flush();
  first();
  const second = store.subscribe('/users', () => {});
  await flush();
  assert.equal(signal.aborted, false);
  second();
  await flush();
  assert.equal(signal.aborted, true);
  store.clear();
});

test('socket bursts coalesce and invalidation during a request causes exactly one follow-up', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const replies: ((value: unknown) => void)[] = [];
  let calls = 0;
  const store = createResourceStore(() => {
    calls++;
    return new Promise((done) => replies.push(done));
  });
  const stop = store.subscribe('/auctions/one', () => {});
  store.setConnected(true);
  t.mock.timers.tick(1);
  await flush();
  store.changed({ resources: ['/auctions/one'] });
  store.changed({ resources: ['/auctions/one'] });
  assert.equal(calls, 1);
  replies.shift()!({ revision: 1 });
  await flush();
  t.mock.timers.tick(200);
  await flush();
  assert.equal(calls, 2);
  replies.shift()!({ revision: 2 });
  await flush();
  t.mock.timers.tick(1000);
  await flush();
  assert.equal(calls, 2);
  stop();
  await flush();
  store.clear();
});

test('connected reconciliation, disconnect fallback, hidden pause and manual mode', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let calls = 0;
  const store = createResourceStore(async () => ({ revision: ++calls }));
  store.setConnected(true);
  const stop = store.subscribe('/auctions/one', () => {});
  t.mock.timers.tick(1);
  await flush();
  assert.equal(calls, 1);
  t.mock.timers.tick(59_999);
  await flush();
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(calls, 2);
  store.setConnected(false);
  t.mock.timers.tick(10_000);
  await flush();
  assert.equal(calls, 3);
  store.setAvailable(false);
  store.changed({ resources: ['/auctions/one'] });
  t.mock.timers.tick(60_000);
  await flush();
  assert.equal(calls, 3);
  store.setAvailable(true);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(calls, 4);
  store.setMode(0);
  t.mock.timers.tick(60_000);
  await flush();
  assert.equal(calls, 4);
  store.changed({ resources: ['/auctions/one'] });
  t.mock.timers.tick(200);
  await flush();
  assert.equal(calls, 5);
  stop();
  await flush();
  store.clear();
});

test('unrelated auction events do not refetch selected detail, users, or catalog', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  const calls: string[] = [];
  const store = createResourceStore(async (path) => {
    calls.push(path);
    return {};
  });
  store.setMode(0);
  const stops = [
    '/auctions/one',
    '/users',
    '/operations/catalog/Locations',
  ].map((path) => store.subscribe(path, () => {}));
  t.mock.timers.tick(1);
  await flush();
  store.changed({ resources: ['/auctions$', '/auctions/two'] });
  t.mock.timers.tick(1000);
  await flush();
  assert.equal(calls.length, 3);
  for (const stop of stops) stop();
  await flush();
  store.clear();
});

test('GET retry backoff honors Retry-After and stops on client errors', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let calls = 0,
    status = 503;
  const store = createResourceStore(async () => {
    calls++;
    throw Object.assign(new Error('Unavailable'), {
      status,
      retryAfter: 20_000,
    });
  });
  const stop = store.subscribe('/users', () => {});
  t.mock.timers.tick(1);
  await flush();
  t.mock.timers.tick(19_999);
  await flush();
  assert.equal(calls, 1);
  t.mock.timers.tick(1);
  await flush();
  assert.equal(calls, 2);
  status = 403;
  t.mock.timers.tick(20_000);
  await flush();
  assert.equal(calls, 3);
  t.mock.timers.tick(120_000);
  await flush();
  assert.equal(calls, 3);
  stop();
  await flush();
  store.clear();
});

test('auth and preview mutations do not refresh auction data; file writes target their owner', () => {
  assert.deepEqual(mutationResources('/auth/refresh'), []);
  assert.deepEqual(mutationResources('/inventory/preview'), []);
  assert.deepEqual(mutationResources('/files/user/123'), [
    '/files?id=123&owner=user',
  ]);
  assert.ok(
    !mutationResources('/lots/123/watchlist').includes('/workflow/finance'),
  );
});

test('a short socket outage reconciles even a recently fetched resource', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let calls = 0;
  const store = createResourceStore(async () => ({ value: ++calls }));
  store.setConnected(true);
  const stop = store.subscribe('/auctions/one', () => {});
  t.mock.timers.tick(1);
  await flush();
  store.setConnected(false);
  store.setConnected(true);
  t.mock.timers.tick(200);
  await flush();
  assert.equal(calls, 2);
  stop();
  await flush();
  store.clear();
});

test('continuous events cannot indefinitely postpone a refresh', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let calls = 0;
  const store = createResourceStore(async () => ({ value: ++calls }));
  store.setMode(0);
  const stop = store.subscribe('/auctions/one', () => {});
  t.mock.timers.tick(1);
  await flush();
  for (let i = 0; i < 6; i++) {
    store.changed({ resources: ['/auctions/one'] });
    t.mock.timers.tick(100);
    await flush();
  }
  assert.ok(calls >= 2);
  stop();
  await flush();
  store.clear();
});

test('completed import jobs stop polling and inactive data expires', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 });
  let calls = 0;
  const store = createResourceStore(async () => ({
    status: ++calls === 1 ? 'RUNNING' : 'COMPLETED',
  }));
  const stop = store.subscribe('/workflow/image-jobs/one', () => {}, {
    interval: 1500,
  });
  t.mock.timers.tick(1);
  await flush();
  t.mock.timers.tick(1500);
  await flush();
  stop();
  const completed = store.subscribe('/workflow/image-jobs/one', () => {}, {
    interval: 0,
  });
  t.mock.timers.tick(60_000);
  await flush();
  assert.equal(calls, 2);
  completed();
  await flush();
  t.mock.timers.tick(300_000);
  await flush();
  assert.equal(store.snapshot('/workflow/image-jobs/one').data, undefined);
  store.clear();
});
