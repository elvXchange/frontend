import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Countdown,
  Modal,
  date,
  paise,
  rupees,
  type Detail,
  type Lot,
  type User,
} from '../../shared/components/shared';
import { VehicleThumbnail } from './layout';
import { WorkflowCreditBanner } from '../workflow/operations-ui';
import { FilePanel } from '../users/core';
import { apiUrl } from '../../shared/api';
import { matchesVehicleView } from './search';
import { roomRows, roomBidAllowed, quickMatch } from './room-lots';

type Props = {
  detail: Detail;
  user: User;
  now: number;
  busy: boolean;
  loading: boolean;
  back: () => void;
  refresh: () => void;
  interval: number;
  setInterval: (n: number) => void;
  amounts: Record<string, string>;
  setAmount: (id: string, v: string) => void;
  auto: Record<string, boolean>;
  setAuto: (id: string, v: boolean) => void;
  review: (lot: Lot, amount: number, auto: boolean) => void;
  multiple: () => void;
  watch: (lot: Lot) => void;
  stop: (lot: Lot) => void;
};
const tabs = [
  ['OPEN', 'Open vehicles'],
  ['WITH_BIDS', 'Closed with bids'],
  ['WITHOUT_BIDS', 'Closed without bids'],
  ['CANCELLED', 'Cancelled vehicles'],
];
const quicks = ['All Vehicles', 'My Bids', 'Active Bids', 'No Bids'];
export function BuyerRoom(p: Props) {
  const {
    detail: { auction: a, lots, bids },
    now,
    user,
  } = p;
  const [status, tab] = useState('OPEN'),
    [quick, pill] = useState(quicks[0]),
    [query, search] = useState(''),
    [fuel, setFuel] = useState(''),
    [rc, setRc] = useState(''),
    [sort, order] = useState('Lot order'),
    [advanced, expand] = useState(false),
    [page, paginate] = useState(1),
    [size, resize] = useState(25);
  const [panel, open] = useState(''),
    [id, select] = useState(''),
    [demo, setDemo] = useState(/^\[DEMO\b/i.test(a.title)),
    [copy, setCopy] = useState('');
  const [credit, setCredit] = useState<number | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [nextPanel, setNextPanel] = useState('');
  const pendingReview = useRef<Parameters<Props['review']> | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.key === '/' &&
        !e.altKey &&
        !e.ctrlKey &&
        !e.metaKey &&
        !document.querySelector('dialog[open]') &&
        !(
          e.target instanceof Element &&
          e.target.closest('input,textarea,select,[contenteditable=true]')
        )
      ) {
        e.preventDefault();
        input.current?.focus();
      }
    }
    window.addEventListener('keydown', shortcut);
    return () => window.removeEventListener('keydown', shortcut);
  }, []);
  const rows = useMemo(
      () => roomRows(lots, status, quick, query, fuel, rc, sort),
      [lots, status, quick, query, fuel, rc, sort],
    ),
    pages = Math.max(1, Math.ceil(rows.length / size)),
    current = Math.min(page, pages),
    start = (current - 1) * size;
  const lot = lots.find((l) => l.id === id),
    min = lot
      ? lot.current_bid === null
        ? lot.starting_price
        : lot.current_bid + lot.increment
      : 0;
  function show(kind: string, l: Lot) {
    select(l.id);
    open(kind);
  }
  function reset() {
    search('');
    setFuel('');
    setRc('');
    pill(quicks[0]);
    order('Lot order');
    paginate(1);
  }
  const bidHistory = useMemo(() => {
    const byLot = new Map<string, typeof bids>();
    for (const bid of bids) {
      const list = byLot.get(bid.lot_id) || [];
      list.push(bid);
      byLot.set(bid.lot_id, list);
    }
    return byLot;
  }, [bids]);
  function history(list: typeof bids) {
    return list.length ? (
      <ul className="room-history">
        {list.map((b) => (
          <li key={b.id}>
            Lot #{b.lot_number} · {rupees(b.amount)} {b.is_auto && '· Auto'}{' '}
            <small>{date(b.created_at)}</small>
          </li>
        ))}
      </ul>
    ) : (
      <p>No bids to display.</p>
    );
  }
  return (
    <section className="room bl-list">
      <div className="room-actions">
        <button onClick={p.back}>← Back to auctions</button>
        <div>
          {demo && <button onClick={() => setDemo(false)}>DEMO DATA ×</button>}{' '}
          <button onClick={() => open('terms')}>
            <svg
              className="room-icon"
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
              <polyline points="14 2 14 8 20 8"></polyline>
              <line x1="16" y1="13" x2="8" y2="13"></line>
              <line x1="16" y1="17" x2="8" y2="17"></line>
            </svg>{' '}
            Terms &amp; conditions
          </button>
        </div>
      </div>
      <header className="room-hero">
        <div className="room-summary">
          <div>
            <small>INSURANCE / AUCTION DETAILS</small>{' '}
            <span className="bl-pill">{a.status}</span>
            <h1>{a.title}</h1>
            <button
              className="room-id"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(a.id);
                  setCopy('Copied');
                } catch {
                  setCopy('Select the ID to copy');
                }
              }}
            >
              Auction ID: {a.id}{' '}
              <svg
                className="room-icon"
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
              </svg>
            </button>{' '}
            <span role="status">{copy}</span>
          </div>
          <div>
            <small>TIME REMAINING</small>
            <Countdown now={now} until={a.ends_at} />
          </div>
        </div>
        <div className="room-meta">
          <span>
            Seller: <b>{a.insurer}</b>
          </span>
          <span>
            Vehicle category: <b>{a.category || '—'}</b>
          </span>
          <span>
            Event location: <b>{a.location}</b>
          </span>
          {lots.some((l) => l.reserve_price != null) && (
            <span>
              Reserve: <b>Yes</b>
            </span>
          )}
          <span>Starts: {date(a.starts_at)}</span>
          <span>Closes: {date(a.ends_at)}</span>
        </div>
        <WorkflowCreditBanner
          onCredit={setCredit}
          insurer={a.insurer}
          enforced={!!a.enforce_limits}
        />
      </header>
      {a.banner && <p className="alert alert-info">{a.banner}</p>}
      <div className="bl-panel">
        <div className="room-tabs">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              aria-pressed={status === k}
              onClick={() => {
                tab(k);
                paginate(1);
              }}
            >
              {label}{' '}
              <b>
                {lots.filter((l) => matchesVehicleView(l, k, false)).length}
              </b>
            </button>
          ))}
          <select
            aria-label="Auto refresh interval"
            value={p.interval}
            onChange={(e) => p.setInterval(+e.target.value)}
          >
            {[-1, 0, 10, 20, 30].map((n) => (
              <option key={n} value={n}>
                {n === -1 ? 'Auto' : n ? n + ' sec' : 'Manual'}
              </option>
            ))}
          </select>
          <button disabled={p.loading} onClick={p.refresh}>
            <svg
              className="room-icon"
              aria-hidden="true"
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="23 4 23 10 17 10"></polyline>
              <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
            </svg>{' '}
            Sync
          </button>
        </div>
        <div className="room-toolbar">
          <div>
            {quicks.map((q) => (
              <button
                key={q}
                aria-pressed={quick === q}
                onClick={() => {
                  pill(q);
                  paginate(1);
                }}
              >
                {q}{' '}
                {
                  lots.filter(
                    (l) =>
                      matchesVehicleView(l, status, false) && quickMatch(l, q),
                  ).length
                }
              </button>
            ))}{' '}
            <button onClick={() => open('gallery')}>
              <svg
                className="room-icon"
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <circle cx="8.5" cy="8.5" r="1.5"></circle>
                <polyline points="21 15 16 10 5 21"></polyline>
              </svg>{' '}
              View all images
            </button>
          </div>
          <div>
            <input
              ref={input}
              aria-label="Search vehicles"
              placeholder="Search vehicle, registration or LAN…"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                paginate(1);
              }}
            />
            <select
              aria-label="Sort vehicles"
              value={sort}
              onChange={(e) => {
                order(e.target.value);
                paginate(1);
              }}
            >
              {[
                'Lot order',
                'Lowest UP price',
                'Highest current bid',
                'Ending soonest',
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
            <button aria-expanded={advanced} onClick={() => expand(!advanced)}>
              <svg
                className="room-icon"
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="4" y1="21" x2="4" y2="14"></line>
                <line x1="4" y1="10" x2="4" y2="3"></line>
                <line x1="12" y1="21" x2="12" y2="12"></line>
                <line x1="12" y1="8" x2="12" y2="3"></line>
                <line x1="20" y1="21" x2="20" y2="16"></line>
                <line x1="20" y1="12" x2="20" y2="3"></line>
                <line x1="1" y1="14" x2="7" y2="14"></line>
                <line x1="9" y1="8" x2="15" y2="8"></line>
                <line x1="17" y1="16" x2="23" y2="16"></line>
              </svg>{' '}
              All filters
            </button>
            {(query ||
              fuel ||
              rc ||
              quick !== quicks[0] ||
              sort !== 'Lot order') && <button onClick={reset}>Reset</button>}
          </div>
        </div>
        {advanced && (
          <div className="room-filter">
            {['Fuel type', 'RC status'].map((key, i) => (
              <label key={key}>
                {key}{' '}
                <select
                  value={i ? rc : fuel}
                  onChange={(e) => {
                    (i ? setRc : setFuel)(e.target.value);
                    paginate(1);
                  }}
                >
                  <option value="">All</option>
                  {[
                    ...new Set(
                      lots
                        .map((l) =>
                          String((i ? l.metadata?.rc_status : l.fuel) || ''),
                        )
                        .filter(Boolean),
                    ),
                  ]
                    .sort()
                    .map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                </select>
              </label>
            ))}
          </div>
        )}
        <div className="bl-scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Image',
                  'Vehicle details',
                  'Start / end time',
                  'UP price / increment',
                  'Current price / status',
                  'Action',
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(start, start + size).map((l) => (
                <tr key={l.id}>
                  <td>
                    <VehicleThumbnail
                      lot={l}
                      onOpen={() => show('inspect', l)}
                    />
                  </td>
                  <td>
                    <small>LOT {String(l.lot_number).padStart(3, '0')}</small>
                    <b>
                      {l.year} {l.make} {l.model}
                    </b>
                    <small>
                      {l.registration} · {l.fuel}
                    </small>
                    <small>
                      RC/DOC: {l.metadata?.rc_status || '—'} · Yard:{' '}
                      {l.metadata?.yard || a.location}
                    </small>
                    <button
                      className="room-link"
                      onClick={() => show('inspect', l)}
                    >
                      View details ↗
                    </button>
                  </td>
                  <td>
                    Start: {date(l.starts_at)}
                    <small>End: {date(l.ends_at)}</small>
                    {l.status === 'OPEN' && (
                      <Countdown
                        until={
                          now < Date.parse(l.starts_at)
                            ? l.starts_at
                            : l.ends_at
                        }
                        now={now}
                      />
                    )}
                  </td>
                  <td>
                    {l.show_start_price === false
                      ? 'Hidden'
                      : rupees(l.starting_price)}
                    <small>Increment {rupees(l.increment)}</small>
                  </td>
                  <td>
                    {l.show_current_price === false
                      ? 'Hidden'
                      : rupees(l.current_bid)}
                    <small>
                      {l.is_mine ? 'You are leading' : l.status} · {l.bid_count}{' '}
                      bids
                    </small>
                  </td>
                  <td>
                    <button
                      className="bl-enter"
                      disabled={p.busy || !roomBidAllowed(a, l, user, now)}
                      onClick={() => show('bid', l)}
                    >
                      {l.is_mine ? 'Raise Bid' : 'Bid Now'} →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <div className="bl-empty">No vehicles in this view</div>
        )}
        <div className="bl-pagination">
          <label>
            Rows{' '}
            <select
              value={size}
              onChange={(e) => {
                resize(+e.target.value);
                paginate(1);
              }}
            >
              {[25, 50, 100].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          Showing {rows.length ? start + 1 : 0}–
          {Math.min(start + size, rows.length)} of {rows.length} vehicles
          <div>
            <button
              disabled={current === 1}
              aria-label="Previous page"
              onClick={() => paginate(current - 1)}
            >
              ‹
            </button>{' '}
            {current}{' '}
            <button
              disabled={current === pages}
              aria-label="Next page"
              onClick={() => paginate(current + 1)}
            >
              ›
            </button>
          </div>
        </div>
      </div>
      <div className="room-extra">
        <button onClick={() => open('history')}>My bid history</button>
        {lots.some((l) => p.amounts[l.id] !== undefined) && (
          <button disabled={p.busy} onClick={p.multiple}>
            Submit multiple bids
          </button>
        )}
      </div>
      {panel && (
        <Modal
          key={panel}
          title={
            {
              terms: 'Terms & conditions',
              gallery: 'Vehicle image gallery',
              history: 'My bid history',
              inspect: 'Vehicle inspection',
              bid: 'Quick bid',
            }[panel] || ''
          }
          className={
            ['inspect', 'bid'].includes(panel)
              ? 'room-dialog room-drawer'
              : 'room-dialog'
          }
          slideRight={['inspect', 'bid'].includes(panel)}
          dismissOnBackdrop={['inspect', 'bid'].includes(panel)}
          closing={reviewing || !!nextPanel}
          onClose={() => {
            const review = pendingReview.current;
            pendingReview.current = null;
            setReviewing(false);
            open(nextPanel);
            setNextPanel('');
            if (review) p.review(...review);
          }}
        >
          {panel === 'terms' && (
            <>
              <p>
                {a.terms ||
                  'No additional terms were supplied for this auction.'}
              </p>
              <FilePanel owner="auction" id={a.id} editable={false} />
            </>
          )}
          {panel === 'history' && history(bids)}
          {panel === 'gallery' && (
            <div className="room-gallery">
              {lots.some((l) => l.image_id) ? (
                lots
                  .filter((l) => l.image_id)
                  .map((l) => (
                    <div key={l.id}>
                      <VehicleThumbnail
                        lot={l}
                        onOpen={() => show('inspect', l)}
                      />
                      <small>{l.registration}</small>
                    </div>
                  ))
              ) : (
                <p>No vehicle images available.</p>
              )}
            </div>
          )}
          {['inspect', 'bid'].includes(panel) &&
            (lot ? (
              <>
                <small>LOT {lot.lot_number}</small>
                <h3>
                  {lot.make} {lot.model}
                </h3>
                <p>
                  {lot.registration} · {lot.year} · {lot.fuel}
                </p>
                {panel === 'inspect' ? (
                  <>
                    <FilePanel owner="lot" id={lot.id} editable={false} />
                    <div className="room-extra">
                      <a
                        href={apiUrl(
                          '/workflow/lots/' + id + '/pdf?kind=vehicle',
                        )}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Vehicle PDF
                      </a>
                      <a href={apiUrl('/workflow/lots/' + id + '/images.zip')}>
                        Download images
                      </a>
                    </div>
                    <dl>
                      {Object.entries({
                        Condition: lot.condition,
                        ...lot.metadata,
                      }).map(([k, v]) => (
                        <div key={k}>
                          <dt>{k.replaceAll('_', ' ')}</dt>
                          <dd>{v || '—'}</dd>
                        </div>
                      ))}
                    </dl>
                    <h4>Bid activity</h4>
                    {history(bidHistory.get(id) || [])}
                    <div className="room-extra">
                      <button
                        disabled={p.busy}
                        aria-pressed={lot.watched}
                        onClick={() => p.watch(lot)}
                      >
                        {lot.watched
                          ? 'Remove from watchlist'
                          : 'Add to watchlist'}
                      </button>
                      <button
                        disabled={!roomBidAllowed(a, lot, user, now) || p.busy}
                        onClick={() => setNextPanel('bid')}
                      >
                        Bid Now →
                      </button>
                    </div>
                  </>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (pendingReview.current) return;
                      if (roomBidAllowed(a, lot, user, now)) {
                        pendingReview.current = [
                          lot,
                          paise(p.amounts[id] ?? String(min / 100)),
                          !!p.auto[id] &&
                            lot.show_current_price !== false &&
                            !lot.max_bids,
                        ];
                        setReviewing(true);
                      }
                    }}
                  >
                    <div className="room-meta">
                      <span>
                        Current price{' '}
                        <b>
                          {lot.show_current_price === false
                            ? 'Hidden'
                            : rupees(lot.current_bid)}
                        </b>
                      </span>
                      <span>
                        Increment <b>{rupees(lot.increment)}</b>
                      </span>
                    </div>
                    <label>
                      Bid amount (₹)
                      <input
                        type="number"
                        required
                        min={min / 100}
                        step={lot.increment / 100}
                        max="1000000000"
                        value={p.amounts[id] ?? String(min / 100)}
                        onChange={(e) => p.setAmount(id, e.target.value)}
                      />
                    </label>
                    <small>Minimum {rupees(min)}</small>
                    {credit !== null && (
                      <div className="room-preview">
                        <span>
                          Available credit <b>{rupees(credit)}</b>
                        </span>
                        <span>
                          Estimated remaining{' '}
                          <b>
                            {rupees(
                              Math.max(
                                0,
                                credit +
                                  (lot.is_mine ? lot.current_bid || 0 : 0) -
                                  paise(p.amounts[id] ?? String(min / 100)),
                              ),
                            )}
                          </b>
                        </span>
                      </div>
                    )}
                    <div className="room-extra">
                      {[1, 2, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            p.setAmount(
                              id,
                              String(
                                (Math.max(min, paise(p.amounts[id] || '0')) +
                                  n * lot.increment) /
                                  100,
                              ),
                            )
                          }
                        >
                          +{rupees(n * lot.increment)}
                        </button>
                      ))}
                    </div>
                    {lot.show_current_price !== false && !lot.max_bids && (
                      <label>
                        <input
                          type="checkbox"
                          checked={!!p.auto[id]}
                          onChange={(e) => p.setAuto(id, e.target.checked)}
                        />{' '}
                        Auto bid (maximum)
                      </label>
                    )}
                    {lot.auto_maximum != null && (
                      <button
                        type="button"
                        disabled={p.busy}
                        onClick={() => p.stop(lot)}
                      >
                        Stop auto bidding · {rupees(lot.auto_maximum)}
                      </button>
                    )}
                    <button
                      className="bl-enter"
                      disabled={
                        reviewing ||
                        p.busy ||
                        !roomBidAllowed(a, lot, user, now)
                      }
                    >
                      Review bid
                    </button>
                  </form>
                )}
              </>
            ) : (
              <p>This vehicle is no longer available.</p>
            ))}
        </Modal>
      )}
    </section>
  );
}
