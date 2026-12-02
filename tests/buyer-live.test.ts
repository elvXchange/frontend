import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BuyerLive } from '../src/features/auctions/BuyerLive';
import type { Auction } from '../src/shared/components/shared';

test('buyer workspace counts live events and applies the session saved filter', () => {
  const auctions = ['Saved event', 'Unsaved event', 'Upcoming event'].map(
    (title, i) => ({
      id: String(i),
      title,
      status: i === 2 ? 'UPCOMING' : 'LIVE',
      insurer: 'Seller',
      location: 'Delhi',
      category: '4W',
      ends_at: '2026-12-01T10:00:00Z',
      starts_at: '2026-11-30T10:00:00Z',
      bid_count: 2,
      lot_count: 3,
    }),
  ) as Auction[];
  const noop = () => {};
  const html = renderToStaticMarkup(
    createElement(BuyerLive, {
      auctions,
      saved: ['0'],
      savedOnly: true,
      loading: false,
      busy: false,
      now: Date.parse('2026-12-01T08:00:00Z'),
      enter: noop,
      refresh: noop,
      toggle: noop,
      clearSavedFilter: noop,
    }),
  );
  assert.match(html, /2 Active/);
  assert.match(html, /Saved event/);
  assert.match(html, /of 1 auctions/);
  assert.doesNotMatch(html, /Unsaved event|Upcoming event/);
});
