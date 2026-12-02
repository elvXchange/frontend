import type { Auction, Lot, User } from '../../shared/components/shared';
import { matchesVehicleView } from './search';

export function roomBidAllowed(a: Auction, l: Lot, user: User, now: number) {
  return (
    (!a.mode || a.mode === 'ONLINE') &&
    !a.cancelled_at &&
    a.status === 'LIVE' &&
    l.status === 'OPEN' &&
    now >= Date.parse(l.starts_at) &&
    now < Date.parse(l.ends_at) &&
    ['ACTIVE', 'TRAINED'].includes(user.status) &&
    user.insurance_eligible !== false
  );
}
export function quickMatch(l: Lot, q: string) {
  return q === 'My Bids'
    ? l.own_bid_count > 0
    : q === 'Active Bids'
      ? l.bid_count > 0
      : q === 'No Bids'
        ? !l.bid_count
        : true;
}
export function roomRows(
  lots: Lot[],
  status: string,
  quick: string,
  query: string,
  fuel: string,
  rc: string,
  sort: string,
) {
  return lots
    .filter(
      (l) =>
        matchesVehicleView(l, status, false) &&
        quickMatch(l, quick) &&
        (!fuel || l.fuel === fuel) &&
        (!rc || String(l.metadata?.rc_status) === rc) &&
        [
          l.make,
          l.model,
          l.registration,
          l.metadata?.variant,
          l.metadata?.loan_account_no,
          l.lot_number,
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) => {
      if (sort === 'Ending soonest')
        return Date.parse(a.ends_at) - Date.parse(b.ends_at);
      if (sort === 'Lowest UP price')
        return (
          (a.show_start_price === false ? Infinity : a.starting_price) -
          (b.show_start_price === false ? Infinity : b.starting_price)
        );
      if (sort === 'Highest current bid')
        return (
          (b.show_current_price === false ? 0 : b.current_bid || 0) -
          (a.show_current_price === false ? 0 : a.current_bid || 0)
        );
      return a.lot_number - b.lot_number;
    });
}
