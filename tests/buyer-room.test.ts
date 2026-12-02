import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  roomBidAllowed,
  roomRows,
  quickMatch,
} from '../src/features/auctions/room-lots';
import type { Auction, Lot, User } from '../src/shared/components/shared';

const lot = {
  id: 'a',
  make: 'Tata',
  model: 'Ace',
  year: 2022,
  condition: '',
  increment: 100,
  current_bid: 10100,
  is_mine: true,
  won: false,
  watched: false,
  auto_maximum: null,
  status: 'OPEN',
  lot_number: 1,
  fuel: 'Diesel',
  bid_count: 2,
  own_bid_count: 1,
  metadata: { rc_status: 'Original' },
  registration: 'DL01',
  starting_price: 10000,
  starts_at: '2026-01-01T00:00:00Z',
  ends_at: '2026-01-02T00:00:00Z',
} satisfies Lot;
test('room filters and sorts eligible rows before pagination', () => {
  const lots = [
    lot,
    { ...lot, id: 'b', lot_number: 2, starting_price: 5000 },
    { ...lot, id: 'c', fuel: 'Petrol' },
    { ...lot, id: 'd', status: 'CLOSED' },
  ];
  const rows = roomRows(
    lots,
    'OPEN',
    'My Bids',
    'dl01',
    'Diesel',
    'Original',
    'Lowest UP price',
  );
  assert.deepEqual(
    rows.map((l) => l.id),
    ['b', 'a'],
  );
  assert.equal(rows.slice(1, 2)[0].id, 'a');
  assert.equal(
    lots.filter((l) => l.status === 'OPEN' && quickMatch(l, 'Active Bids'))
      .length,
    3,
  );
  assert.equal(quickMatch(lot, 'No Bids'), false);
});
test('live bid eligibility responds to a remote close or deadline', () => {
  const auction = { status: 'LIVE', mode: 'ONLINE' } as Auction,
    user = { status: 'TRAINED' } as User,
    now = Date.parse(lot.starts_at);
  assert.ok(roomBidAllowed(auction, lot, user, now));
  assert.equal(
    roomBidAllowed(auction, { ...lot, status: 'CLOSED' }, user, now),
    false,
  );
  assert.equal(
    roomBidAllowed(auction, lot, user, Date.parse(lot.ends_at)),
    false,
  );
  assert.equal(
    roomBidAllowed({ ...auction, mode: 'OFFLINE' }, lot, user, now),
    false,
  );
});
