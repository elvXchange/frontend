// Runs the production frontend against synthetic responses; never connects to application data.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile, rm, realpath } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire(
  new URL('../../backend/package.json', import.meta.url),
);
const { Server } = require('socket.io');
const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const profile = await mkdtemp(path.join(tmpdir(), 'elv-fetch-browser-'));
const aid = '00000000-0000-4000-8000-000000000001';
const lid = '00000000-0000-4000-8000-000000000002';
let role = 'ADMIN';
const rights = {
  ADMIN: [
    'events',
    'results',
    'payments',
    'finance',
    'reports',
    'users',
    'settings',
    'bulk',
  ],
  BUYER: [],
  AUCTION_MANAGER: ['events', 'results', 'payments', 'reports', 'bulk'],
  ACCOUNTS: ['finance', 'payments'],
  BACKEND_OPERATIONS: ['catalog'],
};
const user = () => ({
  id: '00000000-0000-4000-8000-000000000003',
  name: 'Synthetic User',
  username: 'synthetic',
  email: 'synthetic@example.test',
  phone: '',
  role,
  status: 'ACTIVE',
  permissions: rights[role],
  insurance_eligible: true,
});
const auction = {
  id: aid,
  title: 'Synthetic auction',
  insurer: 'Synthetic insurer',
  location: 'Test city',
  category: '4W',
  status: 'LIVE',
  starts_at: new Date(Date.now() - 60_000).toISOString(),
  ends_at: new Date(Date.now() + 3_600_000).toISOString(),
  lot_count: 1,
  bid_count: 0,
  auction_number: 1,
  mode: 'ONLINE',
  terms: 'Synthetic terms',
  enforce_limits: true,
};
const lot = {
  id: lid,
  auction_id: aid,
  lot_number: 1,
  registration: 'SYNTHETIC-1',
  make: 'Synthetic',
  model: 'Vehicle',
  year: 2020,
  fuel: 'Petrol',
  condition: 'Test',
  starting_price: 100000,
  increment: 1000,
  current_bid: null,
  bid_count: 0,
  own_bid_count: 0,
  metadata: {},
  status: 'OPEN',
  starts_at: auction.starts_at,
  ends_at: auction.ends_at,
};
let requests = [];
const errors = [];
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    const endpoint = url.pathname.slice(4);
    requests.push(endpoint + url.search);
    let value;
    if (endpoint === '/auth/me') value = user();
    else if (endpoint === '/auth/refresh') value = { ok: true };
    else if (endpoint === '/auctions')
      value = { auctions: [auction], serverTime: new Date().toISOString() };
    else if (endpoint === '/auctions/' + aid)
      value = {
        auction,
        lots: [lot],
        bids: [],
        serverTime: new Date().toISOString(),
      };
    else if (endpoint === '/users' || endpoint === '/workflow/buyers')
      value = [user()];
    else if (endpoint === '/workflow/finance')
      value = {
        entries: [],
        balances: [],
        limits: [
          {
            insurer: auction.insurer,
            available_amount: 10000000,
            available_vehicles: 10,
          },
        ],
      };
    else if (endpoint === '/operations/activity')
      value = { rows: [], more: false };
    else if (endpoint === '/operations/callers')
      value = { users: [], locations: [], sellers: [], categories: [] };
    else if (
      endpoint.startsWith('/operations/catalog/') ||
      endpoint === '/workflow/lots' ||
      endpoint === '/files' ||
      endpoint === '/blocks' ||
      endpoint === '/blocked-pan' ||
      endpoint.endsWith('/participants')
    )
      value = [];
    else {
      errors.push('Unexpected API: ' + endpoint);
      res.statusCode = 404;
      value = { error: 'Synthetic endpoint not provided' };
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(value));
    return;
  }
  try {
    const relative =
      url.pathname === '/'
        ? 'index.html'
        : decodeURIComponent(url.pathname.slice(1));
    const target = path.resolve(dist, relative);
    assert.ok(target.startsWith(dist));
    const bytes = await readFile(target);
    const types = {
      '.html': 'text/html',
      '.js': 'text/javascript',
      '.css': 'text/css',
      '.woff2': 'font/woff2',
      '.woff': 'font/woff',
    };
    res.setHeader(
      'Content-Type',
      types[path.extname(target)] || 'application/octet-stream',
    );
    res.end(bytes);
  } catch {
    res.statusCode = 404;
    res.end();
  }
});
const io = new Server(server);
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = 'http://127.0.0.1:' + server.address().port;
const chrome = spawn(
  process.env.CHROME_PATH ||
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  [
    '--no-sandbox',
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--remote-debugging-port=0',
    '--user-data-dir=' + profile,
    'about:blank',
  ],
  { windowsHide: true, stdio: 'ignore' },
);
let socket;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
try {
  let port;
  for (let i = 0; i < 100 && !port; i++) {
    try {
      port = (
        await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')
      ).split('\n')[0];
    } catch {
      await wait(100);
    }
  }
  assert.ok(port, 'Chrome must expose its isolated debugging port');
  const targets = await (
    await fetch('http://127.0.0.1:' + port + '/json/list')
  ).json();
  socket = new WebSocket(
    targets.find((t) => t.type === 'page').webSocketDebuggerUrl,
  );
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  let sequence = 0;
  const pending = new Map();
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown')
      errors.push(
        message.params.exceptionDetails.exception?.description ||
          message.params.exceptionDetails.text,
      );
    const callback = pending.get(message.id);
    if (callback) {
      pending.delete(message.id);
      message.error
        ? callback.reject(new Error(message.error.message))
        : callback.resolve(message.result);
    }
  };
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sequence;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Browser command timed out: ' + method));
      }, 10_000);
      pending.set(id, {
        resolve: (value) => {
          clearTimeout(timeout);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timeout);
          reject(error);
        },
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  await send('Runtime.enable');
  await send('Page.enable');
  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const until = async (expression, label) => {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await wait(100);
    }
    throw new Error(label + ': ' + (await evaluate('document.body.innerText')));
  };
  const navigate = async (hash, fresh = false) => {
    if (fresh) {
      await send('Page.navigate', { url: 'about:blank' });
      await send('Page.navigate', { url: base + '/#' + hash });
    } else await evaluate('location.hash = ' + JSON.stringify(hash));
  };
  const settled = async () => {
    await wait(700);
    assert.deepEqual(errors, []);
  };
  await navigate('/events/live-auctions', true);
  await until(
    "document.body.innerText.includes('Synthetic auction')",
    'Admin list loads',
  );
  await settled();
  assert.equal(
    requests.filter((p) => p === '/auctions').length,
    1,
    'Initial connection must share the list request',
  );
  assert.equal(requests.filter((p) => p === '/users').length, 0);
  requests = [];
  await wait(11_000);
  assert.deepEqual(
    requests,
    [],
    'Connected idle list must not poll every ten seconds',
  );
  await navigate('/events/live-auction-details/' + aid);
  await until(
    "document.body.innerText.includes('SYNTHETIC-1')",
    'Auction detail loads',
  );
  await settled();
  assert.equal(requests.filter((p) => p === '/auctions').length, 0);
  assert.equal(requests.filter((p) => p === '/auctions/' + aid).length, 1);
  requests = [];
  io.emit('changed', {
    auctionId: 'other',
    resources: ['/auctions$', '/auctions/other'],
  });
  await settled();
  assert.deepEqual(requests, [], 'Other auctions must not reload this detail');
  io.emit('changed', {
    auctionId: aid,
    resources: ['/auctions$', '/auctions/' + aid],
  });
  io.emit('changed', {
    auctionId: aid,
    resources: ['/auctions$', '/auctions/' + aid],
  });
  await settled();
  assert.deepEqual(requests, ['/auctions/' + aid]);
  await navigate('/profile');
  await until(
    "document.body.innerText.includes('Change password')",
    'Profile loads',
  );
  await settled();
  requests = [];
  io.emit('changed', { resources: ['/auctions'] });
  await settled();
  assert.deepEqual(requests, []);
  await navigate('/operations/activity-logs');
  await until(
    "document.querySelector('input[type=search]') !== null",
    'Activity logs load',
  );
  await settled();
  requests = [];
  await evaluate(`(() => { const input = document.querySelector('input[type=search]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    for (const value of ['b', 'bi', 'bid']) { set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true })); } })()`);
  await settled();
  assert.equal(
    requests.filter((p) => p.startsWith('/operations/activity?')).length,
    1,
  );
  assert.ok(requests[0].includes('q=bid'));
  for (const [nextRole, route, expected, forbidden] of [
    [
      'ACCOUNTS',
      '/operations/payment-mis',
      '/workflow/lots',
      ['/users', '/auctions', '/workflow/finance', '/workflow/buyers'],
    ],
    [
      'ACCOUNTS',
      '/operations/rsd-limits',
      '/workflow/finance',
      ['/users', '/auctions', '/workflow/lots'],
    ],
    [
      'BACKEND_OPERATIONS',
      '/operations/locations',
      '/operations/catalog/Locations',
      ['/users', '/auctions', '/workflow/lots', '/workflow/finance'],
    ],
    ['AUCTION_MANAGER', '/events/live-auctions', '/auctions', ['/users']],
  ]) {
    role = nextRole;
    requests = [];
    await navigate(route, true);
    await until(
      "!document.body.innerText.includes('Connecting to your workspace') && document.querySelector('.site-header') !== null",
      nextRole + ' loads',
    );
    await settled();
    assert.ok(requests.includes(expected), nextRole + ' needs ' + expected);
    for (const endpoint of forbidden)
      assert.ok(
        !requests.includes(endpoint),
        nextRole + ' must not fetch ' + endpoint,
      );
    if (['ACCOUNTS', 'BACKEND_OPERATIONS'].includes(nextRole)) {
      requests = [];
      await navigate('/profile');
      await until(
        "document.body.innerText.includes('Change password')",
        nextRole + ' profile loads',
      );
      await settled();
      assert.ok(
        !requests.some((p) => /^\/(files|auctions|users)(?:[/?]|$)/.test(p)),
        nextRole + ' profile must not request unavailable or unrelated data',
      );
    }
  }
  role = 'BUYER';
  requests = [];
  await navigate('/events/live-auction-details/' + aid, true);
  await until("document.querySelector('dialog') !== null", 'Buyer entry terms');
  await settled();
  await evaluate(
    "[...document.querySelectorAll('dialog input[type=checkbox]')][0].click()",
  );
  await evaluate(
    "[...document.querySelectorAll('dialog button')].find(b => b.textContent.trim() === 'Agree').click()",
  );
  await until(
    "document.body.innerText.includes('Open vehicles')",
    'Buyer room loads',
  );
  await settled();
  assert.equal(
    requests.filter((p) => p === '/auctions/' + aid).length,
    1,
    'Entry reuses detail',
  );
  assert.equal(requests.filter((p) => p === '/workflow/finance').length, 1);
  requests = [];
  io.emit('changed', { resources: ['/auctions/' + aid] });
  await settled();
  assert.deepEqual(
    requests,
    ['/auctions/' + aid],
    'Detail timestamps must not cause finance fetches',
  );
  io.emit('changed', { resources: ['/workflow/finance'] });
  await settled();
  assert.equal(requests.filter((p) => p === '/workflow/finance').length, 1);
  assert.deepEqual(errors, []);
  console.log(
    'PASS: synthetic production-browser fetching checks across all five roles, idle timing, scoped events, entry reuse, finance isolation, and search debounce.',
  );
} finally {
  socket?.close();
  chrome.kill();
  server.closeAllConnections();
  await new Promise((resolve) => io.close(resolve));
  await wait(500);
  const root = await realpath(tmpdir()),
    target = await realpath(profile);
  assert.ok(
    path.dirname(target) === root &&
      path.basename(target).startsWith('elv-fetch-browser-'),
  );
  await rm(target, {
    recursive: true,
    force: true,
    maxRetries: 5,
    retryDelay: 200,
  });
}
