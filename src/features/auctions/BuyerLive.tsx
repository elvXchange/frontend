import { useEffect, useMemo, useRef, useState } from 'react';
import { Countdown, date, type Auction } from '../../shared/components/shared';

export function BuyerLive({
  auctions,
  now,
  enter,
  refresh,
  loading,
  busy,
  saved,
  toggle,
  savedOnly,
  clearSavedFilter,
}: {
  auctions: Auction[];
  now: number;
  enter: (id: string) => void;
  refresh: () => void;
  loading: boolean;
  busy: boolean;
  saved: string[];
  toggle: (id: string) => void;
  savedOnly: boolean;
  clearSavedFilter: () => void;
}) {
  const [cards, setCards] = useState(false),
    [query, search] = useState(''),
    [seller, setSeller] = useState(''),
    [location, setLocation] = useState(''),
    [category, setCategory] = useState('All'),
    [page, setPage] = useState(1),
    [size, setSize] = useState(50);
  const [sort, setSort] = useState<'title' | 'ends_at'>('title'),
    [desc, setDesc] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !document.querySelector('dialog[open]') &&
        !(
          e.target instanceof Element &&
          e.target.closest('input,select,textarea,[contenteditable=true]')
        )
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const live = useMemo(
    () => auctions.filter((a) => a.status === 'LIVE'),
    [auctions],
  );
  const rows = useMemo(
    () =>
      live
        .filter(
          (a) =>
            (!savedOnly || saved.includes(a.id)) &&
            (!seller || a.insurer === seller) &&
            (!location || a.location === location) &&
            (category === 'All' || (a.category || '4W') === category) &&
            [a.title, a.insurer, a.category, a.location]
              .join(' ')
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        )
        .sort(
          (a, b) =>
            (sort === 'title'
              ? a.title.localeCompare(b.title)
              : Date.parse(a.ends_at) - Date.parse(b.ends_at)) *
            (desc ? -1 : 1),
        ),
    [live, savedOnly, saved, seller, location, category, query, sort, desc],
  );
  const pages = Math.max(1, Math.ceil(rows.length / size)),
    current = Math.min(page, pages),
    start = (current - 1) * size;
  function reset() {
    search('');
    setSeller('');
    setLocation('');
    setCategory('All');
    setPage(1);
    clearSavedFilter();
  }
  function order(key: typeof sort) {
    setDesc(sort === key && !desc);
    setSort(key);
    setPage(1);
  }
  const filtered =
    query || seller || location || category !== 'All' || savedOnly;
  const headings = [
    'Event / CUG',
    'Category',
    'Location',
    'Closing time (IST)',
    'Inventory & bids',
    'Status',
    'Action',
  ];
  return (
    <section className="bl-list">
      <div className="bl-heading">
        <div>
          <small>YOUR AUCTION WORKSPACE</small>
          <h1>
            Live Auctions{' '}
            <span className="bl-pill">● {live.length} Active</span>
          </h1>
          <p>
            Browse by auction status, seller, location and vehicle category.
          </p>
        </div>
        <div className="bl-controls">
          <div className="bl-segment">
            {['Table', 'Cards'].map((v, i) => (
              <button
                key={v}
                aria-pressed={cards === !!i}
                onClick={() => setCards(!!i)}
              >
                {i ? '▦' : '☰'} {v}
              </button>
            ))}
          </div>
          <button disabled={loading} onClick={refresh}>
            ↻ Refresh
          </button>
        </div>
      </div>
      <div className="bl-panel">
        <div className="bl-bar">
          <strong>Insurance ({live.length})</strong>
          <div className="bl-categories">
            {['All', '2W', '3W', '4W', 'CE', 'CV', 'FE', 'Mixed'].map((c) => (
              <button
                key={c}
                aria-pressed={category === c}
                onClick={() => {
                  setCategory(c);
                  setPage(1);
                }}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="bl-tools">
          <label className="bl-search">
            ⌕{' '}
            <input
              ref={input}
              aria-label="Search auctions"
              placeholder="Search auctions, sellers or locations..."
              value={query}
              onChange={(e) => {
                search(e.target.value);
                setPage(1);
              }}
            />
            {query ? (
              <button aria-label="Clear search" onClick={() => search('')}>
                ×
              </button>
            ) : (
              <kbd>/</kbd>
            )}
          </label>
          {(['insurer', 'location'] as const).map((k) => (
            <select
              key={k}
              aria-label={k === 'insurer' ? 'Seller' : 'Location'}
              value={k === 'insurer' ? seller : location}
              onChange={(e) => {
                (k === 'insurer' ? setSeller : setLocation)(e.target.value);
                setPage(1);
              }}
            >
              <option value="">
                All {k === 'insurer' ? 'sellers' : 'locations'}
              </option>
              {[...new Set(live.map((a) => a[k]).filter(Boolean))]
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          ))}
          {filtered && <button onClick={reset}>Reset</button>}
        </div>
        {rows.length ? (
          <div className={cards ? 'bl-cards' : 'bl-scroll'}>
            <table>
              <thead>
                <tr>
                  {headings.map((h, i) => (
                    <th key={h}>
                      {i === 0 || i === 3 ? (
                        <button
                          onClick={() => order(i === 0 ? 'title' : 'ends_at')}
                        >
                          {h} ↕
                        </button>
                      ) : (
                        h
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(start, start + size).map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div className="bl-event">
                        <button
                          className="bl-star"
                          aria-label={'Save ' + a.title}
                          aria-pressed={saved.includes(a.id)}
                          onClick={() => toggle(a.id)}
                        >
                          {saved.includes(a.id) ? '★' : '☆'}
                        </button>
                        <div>
                          <button
                            className="bl-title"
                            disabled={busy}
                            onClick={() => enter(a.id)}
                          >
                            {a.title}
                          </button>
                          <small>{a.insurer}</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="bl-tag">{a.category || '4W'}</span>
                    </td>
                    <td>
                      <span className="bl-location">
                        {!cards && (
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                            <circle cx="12" cy="10" r="3" />
                          </svg>
                        )}
                        {a.location}
                      </span>
                    </td>
                    <td title={'Starts ' + date(a.starts_at)}>
                      {date(a.ends_at)}
                      <small>
                        <Countdown now={now} until={a.ends_at} />
                      </small>
                    </td>
                    <td>
                      {a.lot_count} vehicles<small>{a.bid_count} bids</small>
                    </td>
                    <td>
                      <span className="bl-pill">
                        {a.cancelled_at ? 'Cancelled' : '● Live'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="bl-enter"
                        disabled={busy}
                        onClick={() => enter(a.id)}
                      >
                        {cards ? 'Enter Auction Room' : 'Enter'} →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bl-empty">
            <strong>
              {loading ? 'Loading live auctions…' : 'No matching live auctions'}
            </strong>
            {filtered && <button onClick={reset}>Clear filters</button>}
          </div>
        )}
        <div className="bl-pagination">
          <label>
            Rows{' '}
            <select
              value={size}
              onChange={(e) => {
                setSize(+e.target.value);
                setPage(1);
              }}
            >
              {[25, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <span>
            Showing {rows.length ? start + 1 : 0}–
            {Math.min(start + size, rows.length)} of {rows.length} auctions
          </span>
          <div>
            <button
              aria-label="Previous page"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
            >
              ‹
            </button>{' '}
            {current}{' '}
            <button
              aria-label="Next page"
              disabled={current === pages}
              onClick={() => setPage(current + 1)}
            >
              ›
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
