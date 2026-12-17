import { BuyerRoom } from '../features/auctions/BuyerRoom';
import { roomBidAllowed } from '../features/auctions/room-lots';
import { BuyerLive } from '../features/auctions/BuyerLive';
import { apiBaseUrl, apiUrl, resources } from '../shared/api';
import {
  useResourceEffect,
  useResourceLifecycle,
} from '../shared/use-resource';
import { Clock, useBoundaryTime, setClockOffset } from '../shared/clock';
import { scheduleAuction } from '../features/auctions/schedule-auction';
import {
  VehicleCommercial,
  WorkflowCreditBanner,
} from '../features/workflow/operations-ui';
import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { io } from 'socket.io-client';
import 'bootstrap/dist/css/bootstrap.min.css';
import '@fontsource/montserrat/latin-400.css';
import '@fontsource/montserrat/latin-500.css';
import '@fontsource/montserrat/latin-600.css';
import '@fontsource/montserrat/latin-700.css';
import '@fontsource/montserrat/latin-800.css';
import '../styles/style.css';
import '../styles/theme.css';
import '../styles/responsive.css';
import '../styles/buyer-live.css';
import '../styles/buyer-room.css';
import '../styles/staff-workspace.css';
import {
  closedSearch,
  closedFields,
  archiveSince,
  closedVehicleViews,
  matchesVehicleView,
  initialVehicleView,
} from '../features/auctions/search';
const LazyWorkflowLotButton = lazy(() =>
  import('../features/workflow/workflow').then((module) => ({
    default: module.WorkflowLotButton,
  })),
);
function WorkflowLotButton(
  props: React.ComponentProps<typeof LazyWorkflowLotButton>,
) {
  return (
    <Suspense fallback={null}>
      <LazyWorkflowLotButton {...props} />
    </Suspense>
  );
}
import { buyerPagePath } from '../features/auctions/buyer-navigation';
import {
  EventActions,
  VehicleThumbnail,
  BidConfirmation,
  AuctionEntry,
  UserStatus,
} from '../features/auctions/layout';

import {
  api,
  renewSession,
  Brand,
  Field,
  Badge,
  Countdown,
  rupees,
  date,
  paise,
  type User,
  type Lot,
  type Auction,
  type Detail,
} from '../shared/components/shared';
import {
  Profile,
  UserDetails,
  VehicleDetails,
  FilePanel,
  BlockList,
  Participants,
  AddVehicles,
} from '../features/users/core';

import { Login } from '../features/auth/Login';
const LazyUserForm = lazy(() =>
  import('../features/users/UserForm').then((module) => ({
    default: module.UserForm,
  })),
);
function UserForm(props: React.ComponentProps<typeof LazyUserForm>) {
  return (
    <Suspense fallback={null}>
      <LazyUserForm {...props} />
    </Suspense>
  );
}
const LazyAuctionForm = lazy(() =>
  import('../features/auctions/AuctionForm').then((module) => ({
    default: module.AuctionForm,
  })),
);
function AuctionForm(props: React.ComponentProps<typeof LazyAuctionForm>) {
  return (
    <Suspense fallback={null}>
      <LazyAuctionForm {...props} />
    </Suspense>
  );
}
const LazyOperationsPage = lazy(() =>
  import('../features/workflow/OperationsPage').then((module) => ({
    default: module.OperationsPage,
  })),
);
function OperationsPage(
  props: React.ComponentProps<typeof LazyOperationsPage>,
) {
  return (
    <Suspense fallback={<p role="status">Loading operation...</p>}>
      <LazyOperationsPage {...props} />
    </Suspense>
  );
}
import {
  operationsForUser,
  operationPath,
  operationFromPath,
} from '../features/workflow/operation-pages';
import {
  userGroups,
  matchesUserGroup,
  userGroupPath,
  userGroupFromPath,
} from '../features/users/user-groups';
export default function App() {
  const [operationAuction, setOperationAuction] = useState<Auction | null>(
      null,
    ),
    [statusUser, setStatusUser] = useState<User | null>(null),
    [pendingBid, setPendingBid] = useState<{
      lot: Lot;
      amount: number;
      auto: boolean;
    } | null>(null),
    [entryTerms, setEntryTerms] = useState<Detail | null>(null);
  const [vehiclePage, setVehiclePage] = useState(1),
    [editingVehicle, setEditingVehicle] = useState(false);
  const [vehicleSearch, setVehicleSearch] = useState(''),
    [expandedVehicles, setExpandedVehicles] = useState<Record<string, boolean>>(
      {},
    ),
    [showAllDetails, setShowAllDetails] = useState(false);

  const [addingVehicles, setAddingVehicles] = useState(false);
  const [userDetails, setUserDetails] = useState<string | null>(null),
    [vehicleDetails, setVehicleDetails] = useState<Lot | null>(null),
    [mobileMenu, setMobileMenu] = useState(false);
  const [pageSize, setPageSize] = useState(25),
    [sortKey, setSortKey] = useState('title'),
    [sortDesc, setSortDesc] = useState(false);
  const [insurerFilter, setInsurerFilter] = useState<string[]>([]),
    [locationFilter, setLocationFilter] = useState<string[]>([]),
    [categoryFilter, setCategoryFilter] = useState<string[]>([]),
    [archive, setArchive] = useState('quarter'),
    [lotView, setLotView] = useState('ALL');
  const [autoModes, setAutoModes] = useState<Record<string, boolean>>({}),
    [searchField, setSearchField] = useState(''),
    [refreshSeconds, setRefreshSeconds] = useState(-1);

  const [user, setUser] = useState<User | null>(null),
    [booting, setBooting] = useState(true);
  const [section, setSection] = useState('auctions'),
    [tab, setTab] = useState('LIVE'),
    [operationPage, setOperationPage] = useState('Schedule Auctions'),
    [users, setUsers] = useState<User[]>([]),
    [auctions, setAuctions] = useState<Auction[]>([]);
  const [selected, setSelected] = useState<string | null>(null),
    [detail, setDetail] = useState<Detail | null>(null),
    [query, setQuery] = useState(''),
    [userStatus, setUserStatus] = useState('ALL'),
    [page, setPage] = useState(1);
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [connected, setConnected] = useState(false);
  const [userForm, setUserForm] = useState<User | 'new' | null>(null),
    [auctionForm, setAuctionForm] = useState<Detail | 'new' | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({}),
    [offset, setOffset] = useState(0),
    [detailTab, setDetailTab] = useState('vehicles');
  const requests = useRef<Record<string, string>>({}),
    reviewedEntries = useRef(new Set<string>());
  const canManageEvents =
    user?.role !== 'BUYER' &&
    (user?.role === 'ADMIN' || !!user?.permissions?.includes('events'));
  const restrictedWorkspace = user?.role === 'ACCOUNTS' || user?.role === 'BACKEND_OPERATIONS';
  const isAdmin = !!user && user.role !== 'BUYER',
    now = useBoundaryTime(detail?.lots, offset);
  const [savedEvents, setSavedEvents] = useState<string[]>([]);
  const [savedOnly, setSavedOnly] = useState(false);
  function clearSessionView() {
    resources.clear();
    setRefreshSeconds(-1);
    setSavedEvents([]);
    setSavedOnly(false);
    reviewedEntries.current.clear();
    requests.current = {};
    setOperationAuction(null);
    setStatusUser(null);
    setPendingBid(null);
    setEntryTerms(null);
    setAmounts({});
    setUserDetails(null);
    setVehicleDetails(null);
    setUserForm(null);
    setAuctionForm(null);
    setAddingVehicles(false);
    setDetail(null);
    setSelected(null);
    setUsers([]);
    setAuctions([]);
  }
  const [routeReady, setRouteReady] = useState(false);
  useResourceLifecycle();
  const accessKey = user
    ? JSON.stringify([
        user.id,
        user.role,
        user.permissions,
        user.status,
        user.categories,
        user.locations,
        user.assigned_insurers,
        user.insurance_eligible,
      ])
    : '';
  const previousAccess = useRef(accessKey);
  useEffect(() => {
    if (previousAccess.current && previousAccess.current !== accessKey) {
      resources.clear();
      if (user) resources.seed('/auth/me', user);
    }
    previousAccess.current = accessKey;
  }, [accessKey]);
  useResourceEffect<User>(
    user ? '/auth/me' : null,
    (value) => {
      setUser((current) =>
        JSON.stringify(current) === JSON.stringify(value) ? current : value,
      );
    },
    (e) => setError(e.message),
  );
  const eligible = !!user && routeReady && !restrictedWorkspace;
  const needsAuctions =
    eligible &&
    ((section === 'auctions' && !selected) ||
      (section === 'operations' &&
        ['Link Images', 'Payment MIS'].includes(operationPage)) ||
      !!statusUser ||
      !!userDetails ||
      !!operationAuction);
  const listResource = useResourceEffect<{
    auctions: Auction[];
    serverTime: string;
  }>(
    needsAuctions ? '/auctions' : null,
    (list) => {
      setAuctions(list.auctions);
      setOffset(
        Date.parse(list.serverTime) - resources.snapshot('/auctions').updatedAt,
      );
    },
    (e) => setError(e.message),
    {
      interval: section === 'auctions' && tab !== 'CLOSED' ? undefined : 0,
      reset: () => setAuctions([]),
    },
  );
  const usersResource = useResourceEffect<User[]>(
    eligible &&
      user.role === 'ADMIN' &&
      section === 'users' &&
      !['SSB', 'ASB'].includes(userStatus)
      ? '/users'
      : null,
    setUsers,
    (e) => setError(e.message),
    { reset: () => setUsers([]) },
  );
  const detailResource = useResourceEffect<Detail>(
    eligible && selected ? '/auctions/' + selected : null,
    (d) => {
      setDetail(d);
      setOffset(
        Date.parse(d.serverTime) -
          resources.snapshot('/auctions/' + d.auction.id).updatedAt,
      );
      if (
        user?.role === 'BUYER' &&
        d.auction.status !== 'CLOSED' &&
        !reviewedEntries.current.has(d.auction.id)
      )
        setEntryTerms(d);
    },
    (e) => setError(e.message),
    { reset: () => setDetail(null) },
  );
  const loading =
    listResource.loading || usersResource.loading || detailResource.loading;
  const refresh = useCallback(async () => {
    resources.refreshActive();
  }, []);
  const afterWrite = useCallback(async () => {
    resources.refreshInvalidated();
  }, []);
  useEffect(() => {
    resources.setMode(refreshSeconds);
  }, [refreshSeconds]);
  useEffect(() => {
    setClockOffset(offset);
  }, [offset]);
  useEffect(() => {
    api<User>('/auth/me')
      .then(setUser)
      .catch(() => {})
      .finally(() => setBooting(false));
    const ended = () => {
      clearSessionView();
      setUser(null);
      setDetail(null);
      setSelected(null);
      setUserForm(null);
      setAuctionForm(null);
      setUserDetails(null);
      setVehicleDetails(null);
      setAddingVehicles(false);
    };
    window.addEventListener('session-ended', ended);
    return () => window.removeEventListener('session-ended', ended);
  }, []);
  useEffect(() => {
    if (!user) return;
    const openAttachment = (event: MouseEvent) => {
      const link =
        event.target instanceof Element
          ? event.target.closest('a[href]')
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.origin !== (apiBaseUrl || location.origin) ||
        !link.pathname.startsWith('/api/')
      )
        return;
      event.preventDefault();
      const tab =
        link.target === '_blank' || event.ctrlKey || event.metaKey
          ? window.open('about:blank', '_blank')
          : null;
      if (tab) tab.opener = null;
      void renewSession()
        .then(() => {
          if (tab) tab.location.replace(link.href);
          else {
            const download = link.cloneNode(false) as HTMLAnchorElement;
            download.click();
          }
        })
        .catch((error: Error) => {
          tab?.close();
          setError(error.message);
        });
    };
    document.addEventListener('click', openAttachment);
    const socket = io(apiBaseUrl || undefined, {
      withCredentials: true,
      ...(import.meta.env.VITE_PROXY_POLLING === '1' && { transports: ['polling'] }),
    });
    const onChange = (change: { resources?: string[]; auctionId?: string }) => resources.changed(change);
    socket.on('connect', () => {
      setConnected(true);
      resources.setConnected(true);
    });
    let active = true;
    const reconnect = () => {
      void renewSession()
        .then(() => {
          if (active) socket.connect();
        })
        .catch(() => setConnected(false));
    };
    socket.on('disconnect', (reason) => {
      setConnected(false);
      resources.setConnected(false);
      if (reason === 'io server disconnect') reconnect();
    });
    socket.on('connect_error', (error) => {
      setConnected(false);
      resources.setConnected(false);
      if (error.message === 'Please sign in.') reconnect();
    });
    socket.on('changed', onChange);
    const focus = () => {
      if (!socket.connected && !socket.active) socket.connect();
    };
    window.addEventListener('focus', focus);
    return () => {
      document.removeEventListener('click', openAttachment);
      active = false;
      socket.disconnect();
      resources.setConnected(false);
      setConnected(false);
      window.removeEventListener('focus', focus);
    };
  }, [accessKey]);
  useEffect(() => {
    setPage(1);
  }, [
    query,
    tab,
    userStatus,
    section,
    pageSize,
    insurerFilter,
    locationFilter,
    categoryFilter,
    archive,
  ]);
  useEffect(() => {
    const read = () => {
      const path = location.hash.slice(1);
      setRouteReady(true);
      if (user?.role === 'BUYER' && buyerPagePath(path) !== path) {
        location.replace('#' + buyerPagePath(path));
        return;
      }
      if (user && (user.role === 'ACCOUNTS' || user.role === 'BACKEND_OPERATIONS') && path !== '/profile') {
        const allowed = operationsForUser(user);
        const page = allowed.find(([label]) => label === operationFromPath(path))?.[0] || allowed[0]?.[0];
        if (page) {
          if (path !== operationPath(page)) location.replace('#' + operationPath(page));
          setSection('operations');
          setOperationPage(page);
          setSelected(null);
          setDetail(null);
          return;
        }
      }
      const match = path.match(
        /^\/events\/(live|upcoming|closed)-auction-details\/([a-f0-9-]+)$/i,
      );
      setQuery('');
      setDetail(current => current?.auction.id === match?.[2] ? current : null);
      setMobileMenu(false);
      if (match) {
        setSection('auctions');
        setTab(match[1].toUpperCase());
        setLotView(
          initialVehicleView(
            match[1].toUpperCase(),
            !!user && user.role !== 'BUYER',
          ),
        );
        setSelected(match[2]);
        return;
      }
      setSelected(null);
      if (operationFromPath(path)) {
        setSection('operations');
        setOperationPage(operationFromPath(path)!);
      } else if (path === '/events/link-images') {
        setSection('operations');
        setOperationPage('Link Images');
      } else if (path === '/profile') setSection('profile');
      else if (userGroupFromPath(path)) {
        setSection('users');
        setUserStatus(userGroupFromPath(path)!);
      } else if (
        user?.role !== 'BUYER' &&
        (path.startsWith('/workflow') || path === '/batch-schedule')
      ) {
        setSection('operations');
        setOperationPage(
          operationsForUser(user || { role: 'BUYER' })[0]?.[0] ||
            'Schedule Auctions',
        );
      } else {
        setSection('auctions');
        setTab(
          path.includes('upcoming')
            ? 'UPCOMING'
            : path.includes('closed')
              ? 'CLOSED'
              : 'LIVE',
        );
      }
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [user?.role, user?.permissions]);
  useEffect(
    () => setVehiclePage(1),
    [vehicleSearch, lotView, selected, pageSize],
  );
  async function action(work: () => Promise<unknown>, message: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await work();
      setNotice(message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function navigate(nextSection: string, nextTab = 'LIVE') {
    if (
      user?.role === 'BUYER' &&
      !['auctions', 'profile'].includes(nextSection)
    ) {
      nextSection = 'auctions';
      nextTab = 'LIVE';
    }
    location.hash =
      nextSection === 'users'
        ? userGroupPath(nextTab)
        : nextSection === 'operations'
          ? operationPath(nextTab)
          : nextSection === 'auctions'
            ? '/events/' + nextTab.toLowerCase() + '-auctions'
            : '/' + nextSection;
    setMobileMenu(false);
    setInsurerFilter([]);
    setLocationFilter([]);
    setCategoryFilter([]);
    setSection(nextSection);
    if (nextSection === 'operations') setOperationPage(nextTab);
    if (nextSection === 'users')
      setUserStatus(userGroupFromPath(userGroupPath(nextTab))!);
    setTab(nextTab);
    setSelected(null);
    setDetail(null);
    setQuery('');
    setError('');
    setNotice('');
  }
  async function multipleBids() {
    if (!detail || busy) return;
    const selectedLots = detail.lots.filter(
      (l) =>
        amounts[l.id] !== undefined &&
        l.status === 'OPEN' &&
        now >= Date.parse(l.starts_at) &&
        now < Date.parse(l.ends_at),
    );
    if (!selectedLots.length || selectedLots.length > 50) {
      setError('Enter amounts for 1–50 open vehicles.');
      return;
    }
    if (
      !confirm(
        'Submit ' +
          selectedLots.length +
          ' bid requests? Each bid is validated separately; accepted bids cannot be withdrawn.',
      )
    )
      return;
    setBusy(true);
    setError('');
    let accepted = 0;
    const failures: string[] = [];
    try {
      for (const l of selectedLots) {
        const amount = paise(amounts[l.id]),
          auto = !!autoModes[l.id],
          key = l.id + ':' + amount + String(auto),
          requestId = (requests.current[key] ||= crypto.randomUUID());
        try {
          await api('/lots/' + l.id + '/bids', 'POST', {
            amount,
            auto,
            requestId,
          });
          accepted++;
          delete requests.current[key];
          setAmounts((old) => {
            const next = { ...old };
            delete next[l.id];
            return next;
          });
        } catch (e) {
          failures.push(l.registration + ': ' + (e as Error).message);
        }
      }
      setNotice(
        accepted +
          ' bid requests accepted; ' +
          failures.length +
          ' failed or unconfirmed. Check bid history before retrying.',
      );
      if (failures.length) setError(failures.join(' | '));
      await afterWrite();
    } finally {
      setBusy(false);
    }
  }
  async function editAuction(a: Auction) {
    await action(async () => {
      setAuctionForm(await api<Detail>('/auctions/' + a.id));
    }, '');
  }
  async function enterAuction(id: string) {
    if (isAdmin) {
      openAuction(id);
      return;
    }
    await action(async () => {
      const data = await api<Detail>('/auctions/' + id);
      if (data.auction.status === 'CLOSED') openAuction(id);
      else setEntryTerms(data);
    }, '');
  }
  async function confirmBid(p: { lot: Lot; amount: number; auto: boolean }) {
    const key = p.lot.id + ':' + p.amount + String(p.auto),
      requestId = (requests.current[key] ||= crypto.randomUUID());
    await action(
      async () => {
        await api('/lots/' + p.lot.id + '/bids', 'POST', {
          amount: p.amount,
          auto: p.auto,
          requestId,
        });
        delete requests.current[key];
        setAmounts((old) => {
          const next = { ...old };
          delete next[p.lot.id];
          return next;
        });
      },
      p.auto
        ? 'Auto-bid maximum saved.'
        : 'Bid accepted. Current price updated.',
    );
  }
  function openVehicle(lot: Lot, edit = false) {
    setEditingVehicle(edit);
    setVehicleDetails(lot);
  }
  function openAuction(id: string) {
    setVehicleSearch('');
    setExpandedVehicles({});
    setShowAllDetails(false);
    const status = auctions.find((a) => a.id === id)?.status || 'LIVE';
    setSection('auctions');
    setTab(status);
    setLotView(initialVehicleView(status, isAdmin));
    location.hash =
      '/events/' + status.toLowerCase() + '-auction-details/' + id;
    setDetail(current => current?.auction.id === id ? current : null);
    setSelected(id);
    setDetailTab('vehicles');
    setAmounts({});
    setError('');
    setNotice('');
  }
  const archiveStartTime = archiveSince(archive, now);
  const compare = useCallback(
    (a: unknown, b: unknown) => {
      const key =
        section === 'users' && (sortKey === 'title' || sortKey === 'ends_at')
          ? 'name'
          : sortKey;
      const get = (v: unknown) =>
        String((v as Record<string, unknown>)[key] || '');
      return (
        get(a).localeCompare(get(b), undefined, { numeric: true }) *
        (sortDesc ? -1 : 1)
      );
    },
    [section, sortKey, sortDesc],
  );
  const filteredAuctions = useMemo(
    () =>
      auctions
        .filter(
          (a) =>
            a.status === tab &&
            (!insurerFilter.length || insurerFilter.includes(a.insurer)) &&
            (!locationFilter.length || locationFilter.includes(a.location)) &&
            (!categoryFilter.length ||
              categoryFilter.includes(a.category || '4W')) &&
            (tab !== 'CLOSED' ||
              Date.parse(a.closed_at || a.ends_at) >= archiveStartTime) &&
            (tab === 'CLOSED'
              ? !searchField || !query || closedSearch(a, searchField, query)
              : [a.title, a.insurer, a.location]
                  .join(' ')
                  .toLowerCase()
                  .includes(query.toLowerCase())),
        )
        .sort(compare),
    [
      auctions,
      tab,
      insurerFilter,
      locationFilter,
      categoryFilter,
      archiveStartTime,
      searchField,
      query,
      compare,
    ],
  );
  const filteredUsers = useMemo(
    () =>
      users
        .filter(
          (u) =>
            matchesUserGroup(u, userStatus) &&
            [u.name, u.username, u.email, u.phone]
              .join(' ')
              .toLowerCase()
              .includes(query.toLowerCase()),
        )
        .sort(compare),
    [users, userStatus, query, compare],
  );
  const visibleLots = useMemo(
    () =>
      (detail?.lots || []).filter(
        (l) =>
          matchesVehicleView(l, lotView, isAdmin) &&
          [
            l.registration,
            l.make,
            l.model,
            l.metadata?.variant,
            l.metadata?.loan_account_no,
          ]
            .join(' ')
            .toLowerCase()
            .includes(vehicleSearch.toLowerCase()),
      ),
    [detail?.lots, lotView, isAdmin, vehicleSearch],
  );
  if (booting)
    return (
      <div className="boot">
        <Brand />
        <p>Connecting to your workspace…</p>
      </div>
    );
  if (!user)
    return (
      <Login
        onLogin={(u) => {
          clearSessionView();
          resources.seed('/auth/me', u);
          setUser(u);
          setError('');
          setNotice('');
          window.scrollTo({ top: 0 });
          if (!location.hash.startsWith('#/')) navigate('auctions');
          else window.dispatchEvent(new HashChangeEvent('hashchange'));
        }}
      />
    );
  const vehiclePageSafe = Math.min(
    vehiclePage,
    Math.max(1, Math.ceil(visibleLots.length / pageSize)),
  );
  const rows = section === 'users' ? filteredUsers : filteredAuctions;
  const hasListFilters =
    !!query ||
    (section === 'auctions' &&
      !!(
        insurerFilter.length ||
        locationFilter.length ||
        categoryFilter.length ||
        (tab === 'CLOSED' && archive !== 'quarter')
      ));
  function clearListFilters() {
    setQuery('');
    setInsurerFilter([]);
    setLocationFilter([]);
    setCategoryFilter([]);
    setArchive('quarter');
    setSearchField('');
    setPage(1);
  }
  const safePage = Math.min(
    page,
    Math.max(1, Math.ceil(rows.length / pageSize)),
  );
  const buyerLive = user.role === 'BUYER' && section === 'auctions' && tab === 'LIVE' && !selected;
  const buyerRoom = user.role === 'BUYER' && section === 'auctions' && tab === 'LIVE' && !!selected;
  const Shell = isAdmin || buyerLive || buyerRoom ? 'div' : React.Fragment;
  const AuctionHero = isAdmin ? 'div' : React.Fragment;
  return (
    <Shell
      {...(isAdmin
        ? { className: 'staff-workspace' }
        : buyerLive || buyerRoom
          ? { className: 'buyer-live' }
          : {})}
    >
      <header className={'site-header ' + (mobileMenu ? 'mobile-open' : '')}>
        <button
          className="brand-button"
          onClick={() => restrictedWorkspace ? navigate('operations', operationsForUser(user)[0][0]) : navigate('auctions')}
          aria-label="ELVXCHANGE home"
        >
          <Brand />
        </button>
        <button
          className="mobile-toggle btn btn-light"
          aria-label="Toggle navigation"
          aria-controls="workspace-navigation"
          aria-expanded={mobileMenu}
          onClick={() => setMobileMenu(!mobileMenu)}
        >
          ☰
        </button>
        <nav id="workspace-navigation" aria-label="Main navigation">
          {!restrictedWorkspace && <details className="nav-dropdown">
            <summary className={section === 'auctions' ? 'nav-active' : ''}>
              Events <span>⌄</span>
            </summary>
            <div className="nav-menu">
              {['LIVE', 'UPCOMING', 'CLOSED'].map((s) => (
                <button
                  key={s}
                  onClick={(e) => {
                    navigate('auctions', s);
                    e.currentTarget.closest('details')?.removeAttribute('open');
                  }}
                >
                  {s[0] + s.slice(1).toLowerCase()} Auctions
                </button>
              ))}
              {buyerLive && <button aria-pressed={savedOnly} onClick={e=>{setSavedOnly(!savedOnly);e.currentTarget.closest('details')?.removeAttribute('open')}}>Saved auctions ({savedEvents.length})</button>}
            </div>
          </details>}
          {user.role === 'ADMIN' && (
            <details className="nav-dropdown">
              <summary className={section === 'users' ? 'nav-active' : ''}>
                Users <span>⌄</span>
              </summary>
              <div className="nav-menu">
                {userGroups.map(([status, label]) => (
                  <button
                    key={status}
                    aria-current={
                      section === 'users' && userStatus === status
                        ? 'page'
                        : undefined
                    }
                    onClick={(e) => {
                      navigate('users', status);
                      e.currentTarget
                        .closest('details')
                        ?.removeAttribute('open');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </details>
          )}
          {isAdmin && operationsForUser(user).length > 0 && (
            <details className="nav-dropdown">
              <summary className={section === 'operations' ? 'nav-active' : ''}>
                Operations <span>⌄</span>
              </summary>
              <div className="nav-menu">
                {operationsForUser(user).map(([label]) => (
                  <button
                    key={label}
                    aria-current={
                      section === 'operations' && operationPage === label
                        ? 'page'
                        : undefined
                    }
                    onClick={(e) => {
                      navigate('operations', label);
                      e.currentTarget
                        .closest('details')
                        ?.removeAttribute('open');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </details>
          )}
        </nav>
        <div className="account">
          <span className="avatar">{user.name[0]}</span>
          <details className="nav-dropdown account-dropdown">
            <summary>
              {isAdmin ? user.name : 'Profile'} ⌄
              <small>
                {isAdmin ? user.role.replaceAll('_', ' ') : user.name}
              </small>
            </summary>
            <div className="nav-menu">
              <button
                onClick={(e) => {
                  navigate('profile');
                  e.currentTarget.closest('details')?.removeAttribute('open');
                }}
              >
                Personal Information
              </button>
              <button
                onClick={() =>
                  void action(async () => {
                    await api('/auth/logout', 'POST');
                    clearSessionView();
                    setUser(null);
                    setSelected(null);
                    setDetail(null);
                  }, '')
                }
              >
                Logout
              </button>
            </div>
          </details>
        </div>
        <div className="header-clock">
          <span>SERVER TIME · IST</span>
          <strong>
            <Clock />
          </strong>
        </div>
      </header>
      <div className="workspace-strip">
        <span>
          INSURANCE AUCTIONS <span className="strip-divider">/</span>{' '}
          {user.role.replaceAll('_', ' ')} WORKSPACE
        </span>
        <span className={connected ? 'connection' : 'connection offline'}>
          <i />
          {connected
            ? 'Live updates connected'
            : 'Reconnecting · use Refresh to check bids'}
        </span>
      </div>
      <main className="workspace reference-workspace">
        {error && (
          <div
            className="alert alert-danger d-flex justify-content-between"
            role="alert"
          >
            <span>{error}</span>
            <button
              className="btn-close"
              aria-label="Dismiss error"
              onClick={() => setError('')}
            />
          </div>
        )}
        {notice && (
          <div className="alert alert-success" role="status">
            {notice}
          </div>
        )}
        {buyerLive ? <BuyerLive auctions={auctions} now={now} enter={enterAuction} refresh={refresh} loading={loading} busy={busy} saved={savedEvents} savedOnly={savedOnly} clearSavedFilter={()=>setSavedOnly(false)} toggle={id=>setSavedEvents(ids=>ids.includes(id)?ids.filter(x=>x!==id):[...ids,id])}/> : section === 'operations' ? (
          operationsForUser(user).some(([label]) => label === operationPage) ? (
            <OperationsPage onScheduled={afterWrite}
              key={operationPage}
              page={operationPage}
              auctions={auctions}
              user={user}
            />
          ) : (
            <div className="empty-panel">
              This operation is not available for your role.
            </div>
          )
        ) : section === 'profile' ? (
          <Profile
            user={user}
            onUpdate={value => { const updated = { ...user, ...value, permissions: user.permissions }; resources.seed('/auth/me', updated); setUser(updated); }}
            onSignedOut={() => {
              clearSessionView();
              setUser(null);
            }}
          />
        ) : section === 'users' && ['SSB', 'ASB'].includes(userStatus) ? (
          <BlockList
            mode={userStatus as 'SSB' | 'ASB'}
            onUser={setUserDetails}
          />
        ) : buyerRoom && detail && detail.auction.id === selected && detail.auction.status === 'LIVE' ? (
          <BuyerRoom key={selected} detail={detail} user={user} now={now}
            busy={busy} loading={loading} back={() => navigate('auctions', 'LIVE')}
            refresh={refresh} interval={refreshSeconds} setInterval={setRefreshSeconds}
            amounts={amounts} setAmount={(id, value) => setAmounts(old => ({ ...old, [id]: value }))}
            auto={autoModes} setAuto={(id, value) => setAutoModes(old => ({ ...old, [id]: value }))}
            review={(lot, amount, auto) => setPendingBid({ lot, amount, auto })}
            multiple={multipleBids}
            watch={lot => void action(() => api('/lots/' + lot.id + '/watchlist', 'PUT', { watched: !lot.watched }), 'Watchlist updated.')}
            stop={lot => void action(() => api('/lots/' + lot.id + '/auto/stop', 'POST'), 'Automatic bidding stopped.')}
          />
        ) : selected ? (
          <>
            <button
              className="back-link"
              onClick={() => navigate('auctions', tab)}
            >
              ← Back to auctions
            </button>
            {!detail ? (
              <div className="empty-panel">
                {loading ? 'Loading auction…' : 'Auction could not be loaded.'}
              </div>
            ) : (
              <>
                {user.role === 'BUYER' && (
                  <WorkflowCreditBanner
                    insurer={detail.auction.insurer}
                    enforced={!!detail.auction.enforce_limits}
                  />
                )}
                <AuctionHero
                  {...(isAdmin ? { className: 'staff-auction-hero' } : {})}
                >
                  <div className="page-heading">
                    <div>
                      <span className="eyebrow text-success">
                        INSURANCE / AUCTION DETAILS
                      </span>
                      <h1>{detail.auction.title}</h1>
                      <p>
                        Auction #{detail.auction.auction_number} ·{' '}
                        {detail.auction.insurer}{' '}
                        <span className="text-muted">/</span>{' '}
                        {detail.auction.location}
                      </p>
                    </div>
                    <div className="heading-actions">
                      <Badge
                        status={
                          detail.auction.cancelled_at
                            ? 'CANCELLED'
                            : detail.auction.status
                        }
                      />
                      {isAdmin && (
                        <EventActions
                          auction={detail.auction}
                          includeEnter={false}
                          busy={busy}
                          onEnter={() => openAuction(detail.auction.id)}
                          onEdit={() => setAuctionForm(detail)}
                          onAdd={() => setOperationAuction(detail.auction)}
                          onDone={afterWrite}
                        />
                      )}
                      {isAdmin && detail.auction.status === 'UPCOMING' && (
                        <button
                          className="btn btn-success"
                          disabled={busy}
                          onClick={() => {
                            if (confirm('Start this auction now?'))
                              void action(
                                () =>
                                  api('/auctions/' + selected + '/start', 'POST'),
                                'Auction is live.',
                              );
                          }}
                        >
                          Go live
                        </button>
                      )}
                      {isAdmin && detail.auction.status !== 'CLOSED' && (
                        <button
                          className="btn btn-outline-danger"
                          disabled={busy}
                          onClick={() => {
                            if (
                              confirm(
                                'Close this auction now? Saved bid history will remain.',
                              )
                            )
                              void action(
                                () =>
                                  api('/auctions/' + selected + '/close', 'POST'),
                                'Auction closed.',
                              );
                          }}
                        >
                          Close auction
                        </button>
                      )}
                    </div>
                  </div>
                  {detail.auction.banner && (
                    <div className="alert alert-info">
                      {detail.auction.banner}
                    </div>
                  )}
                  <div className="auction-meta">
                    <div>
                      <span>STARTS</span>
                      <strong>{date(detail.auction.starts_at)}</strong>
                    </div>
                    <div>
                      <span>CLOSES</span>
                      <strong>{date(detail.auction.ends_at)}</strong>
                    </div>
                    <div>
                      <span>
                        {detail.auction.status === 'UPCOMING'
                          ? 'STARTS IN'
                          : detail.auction.status === 'CLOSED'
                            ? 'CLOSED AT'
                            : 'TIME REMAINING'}
                      </span>
                      <strong>
                        {detail.auction.status === 'CLOSED' ? (
                          date(detail.auction.closed_at)
                        ) : (
                          <Countdown
                            until={
                              detail.auction.status === 'UPCOMING'
                                ? detail.auction.starts_at
                                : detail.auction.ends_at
                            }
                            now={now}
                          />
                        )}
                      </strong>
                    </div>
                    <div>
                      <span>INVENTORY</span>
                      <strong>
                        {detail.lots.length} vehicles ·{' '}
                        {detail.lots.reduce((s, l) => s + l.bid_count, 0)} bids
                      </strong>
                    </div>
                  </div>
                </AuctionHero>
                {isAdmin && (
                  <div className="staff-summary">
                    <div>
                      <span>Total inventory</span>
                      <strong>{detail.lots.length}</strong>
                    </div>
                    <div>
                      <span>Open vehicles</span>
                      <strong>
                        {detail.lots.filter((l) => l.status === 'OPEN').length}
                      </strong>
                    </div>
                    <div>
                      <span>Closed with bids</span>
                      <strong>
                        {
                          detail.lots.filter(
                            (l) => l.status === 'CLOSED' && l.bid_count > 0,
                          ).length
                        }
                      </strong>
                    </div>
                    <div>
                      <span>Closed without bids</span>
                      <strong>
                        {
                          detail.lots.filter(
                            (l) => l.status === 'CLOSED' && !l.bid_count,
                          ).length
                        }
                      </strong>
                    </div>
                    <div>
                      <span>Highest bids total</span>
                      <strong>
                        {rupees(
                          detail.lots.reduce(
                            (n, l) => n + (l.current_bid || 0),
                            0,
                          ),
                        )}
                      </strong>
                    </div>
                    <button onClick={() => setDetailTab('participants')}>
                      <span>Bidders</span>
                      <strong>{detail.summary?.bidders || 0}</strong>
                    </button>
                  </div>
                )}
                <div className="auction-detail-card">
                  <div className="tabs">
                    {(detail.auction.status === 'UPCOMING'
                      ? []
                      : [
                          ...(detail.auction.status === 'CLOSED'
                            ? isAdmin
                              ? closedVehicleViews
                              : []
                            : [['OPEN', 'Open Vehicles']]),
                          ['WITH_BIDS', 'Closed With Bids'],
                          ['WITHOUT_BIDS', 'Closed Without Bids'],
                          ...(detail.auction.status === 'CLOSED' && isAdmin
                            ? []
                            : [['CANCELLED', 'Cancelled Vehicles']]),
                        ]
                    ).map(([v, label]) => (
                      <button
                        key={v}
                        aria-pressed={detailTab === 'vehicles' && lotView === v}
                        className={
                          detailTab === 'vehicles' && lotView === v
                            ? 'active'
                            : ''
                        }
                        onClick={() => {
                          setDetailTab('vehicles');
                          setLotView(v);
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div
                    className="tabs detail-tools"
                    aria-label="Additional auction details"
                  >
                    <button
                      className={
                        detailTab === 'vehicles' && lotView === 'ALL'
                          ? 'active'
                          : ''
                      }
                      onClick={() => {
                        setDetailTab('vehicles');
                        setLotView('ALL');
                      }}
                    >
                      All Vehicles <span>{detail.lots.length}</span>
                    </button>
                    <button
                      className={detailTab === 'bids' ? 'active' : ''}
                      onClick={() => setDetailTab('bids')}
                    >
                      {isAdmin ? 'Bid history' : 'My bids'}{' '}
                      <span>{detail.bids.length}</span>
                    </button>
                    <>
                      {isAdmin && (
                        <button
                          className={
                            detailTab === 'participants' ? 'active' : ''
                          }
                          onClick={() => setDetailTab('participants')}
                        >
                          Bidders / participants
                        </button>
                      )}
                    </>
                    <button
                      className={detailTab === 'terms' ? 'active' : ''}
                      onClick={() => setDetailTab('terms')}
                    >
                      Terms & conditions
                    </button>
                    <select
                      aria-label="Auto refresh interval"
                      className="refresh-select ms-auto"
                      value={refreshSeconds}
                      onChange={(e) =>
                        setRefreshSeconds(Number(e.target.value))
                      }
                    >
                      <option value={-1}>Auto</option>
                      <option value={0}>Manual</option>
                      <option value={10}>10 Sec</option>
                      <option value={20}>20 Sec</option>
                      <option value={30}>30 Sec</option>
                    </select>
                    <button onClick={() => void refresh()} disabled={loading}>
                      ↻ Refresh
                    </button>
                  </div>
                  {detailTab === 'vehicles' && (
                    <div className="table-toolbar">
                      <div>
                        <strong>Vehicles ({visibleLots.length})</strong>
                        <button
                          className="text-action ms-3"
                          onClick={() => {
                            setShowAllDetails(!showAllDetails);
                            setExpandedVehicles({});
                          }}
                        >
                          {showAllDetails
                            ? 'Hide all details'
                            : 'Show all details'}
                        </button>
                      </div>
                      <div className="toolbar-right">
                        <label className="search-box">
                          <input
                            aria-label="Search vehicles"
                            placeholder="Search vehicle, registration or LAN…"
                            value={vehicleSearch}
                            onChange={(e) => setVehicleSearch(e.target.value)}
                          />
                        </label>
                        {!isAdmin && detail.auction.status === 'LIVE' && (
                          <button
                            className="btn btn-outline-success btn-sm"
                            disabled={busy || !Object.keys(amounts).length}
                            onClick={() => void multipleBids()}
                          >
                            Place Multiple Bids ({Object.keys(amounts).length})
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {detailTab === 'participants' && isAdmin ? (
                    <Participants id={detail.auction.id} />
                  ) : detailTab === 'terms' ? (
                    <div className="terms">
                      {detail.auction.terms ||
                        'No additional terms were supplied for this auction.'}
                      <FilePanel
                        owner="auction"
                        id={detail.auction.id}
                        editable={isAdmin}
                      />
                    </div>
                  ) : detailTab === 'bids' ? (
                    <div className="table-responsive">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Lot</th>
                            <th>Bidder</th>
                            <th>Amount</th>
                            <th>Placed at (IST)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.bids.map((b) => (
                            <tr key={b.id}>
                              <td>#{b.lot_number}</td>
                              <td>{b.bidder_name}</td>
                              <td className="money">{rupees(b.amount)}</td>
                              <td>
                                {date(b.created_at)}
                                {b.is_auto && <small>Auto bid</small>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!detail.bids.length && (
                        <div className="empty-panel">No bids placed yet.</div>
                      )}
                      <p className="table-note">
                        Latest 500 bids. All accepted bids remain saved in the
                        database.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="table-responsive">
                        <table className="table vehicle-table">
                          <thead>
                            <tr>
                              <th>Image</th>
                              <th>Vehicle Details</th>
                              <th>Start / End Time</th>
                              <th>SP / INCR</th>
                              <th>Current Price / Status</th>
                              <th>Bids</th>
                              <th>{isAdmin ? 'Action' : 'Bid Details'}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleLots
                              .slice(
                                (vehiclePageSafe - 1) * pageSize,
                                vehiclePageSafe * pageSize,
                              )
                              .map((l) => {
                                const minimum =
                                  l.current_bid === null
                                    ? l.starting_price
                                    : l.current_bid + l.increment;
                                const canBid =
                                  !isAdmin &&
                                  (!detail.auction.mode ||
                                    detail.auction.mode === 'ONLINE') &&
                                  detail.auction.status === 'LIVE' &&
                                  l.status === 'OPEN' &&
                                  now >= Date.parse(l.starts_at) &&
                                  now < Date.parse(l.ends_at) &&
                                  ['ACTIVE', 'TRAINED'].includes(user.status) &&
                                  user.insurance_eligible !== false;
                                const expanded =
                                  showAllDetails || expandedVehicles[l.id];
                                const stepBid = (up: boolean) => {
                                  const input = document.getElementById(
                                    'bid-' + l.id,
                                  );
                                  if (input instanceof HTMLInputElement) {
                                    if (up) input.stepUp();
                                    else input.stepDown();
                                    setAmounts((old) => ({
                                      ...old,
                                      [l.id]: input.value,
                                    }));
                                  }
                                };
                                return (
                                  <tr key={l.id}>
                                    <td data-label="Image">
                                      <VehicleThumbnail
                                        lot={l}
                                        onOpen={() => openVehicle(l)}
                                      />
                                    </td>
                                    <td
                                      data-label="Vehicle Details"
                                      className="vehicle-info-cell"
                                    >
                                      <VehicleCommercial lot={l} />
                                      <span className="lot-number">
                                        ITEM{' '}
                                        {String(l.lot_number).padStart(3, '0')}
                                      </span>
                                      <button
                                        className="auction-title"
                                        onClick={() => openVehicle(l)}
                                      >
                                        {l.make} {l.model}{' '}
                                        {l.metadata?.variant || ''}
                                      </button>
                                      <strong>{l.registration}</strong>
                                      <small>
                                        Make Year: {l.year} ·{' '}
                                        {l.fuel || 'Fuel unspecified'}
                                      </small>
                                      <small>
                                        {l.metadata?.rc_status || 'RC unknown'}{' '}
                                        · Owners:{' '}
                                        {l.metadata?.owner_count ?? '—'}
                                      </small>
                                      <small>
                                        Yard:{' '}
                                        {l.metadata?.yard ||
                                          detail.auction.location}
                                      </small>
                                      <button
                                        className="text-action"
                                        aria-expanded={!!expanded}
                                        onClick={() =>
                                          setExpandedVehicles((old) => ({
                                            ...old,
                                            [l.id]: !expanded,
                                          }))
                                        }
                                      >
                                        {expanded
                                          ? 'Hide details'
                                          : 'Show details'}
                                      </button>
                                      {expanded && (
                                        <div className="expanded-vehicle">
                                          <small>
                                            LAN:{' '}
                                            {l.metadata?.loan_account_no || '—'}
                                          </small>
                                          <small>
                                            Condition:{' '}
                                            {l.condition ||
                                              'No condition details supplied'}
                                          </small>
                                          <small>
                                            Transmission:{' '}
                                            {l.metadata?.transmission || '—'}
                                          </small>
                                          <small>
                                            Colour: {l.metadata?.colour || '—'}
                                          </small>
                                          <small>
                                            Inspection:{' '}
                                            {l.metadata?.contact_name || '—'}{' '}
                                            {l.metadata?.contact_number || ''}
                                          </small>
                                        </div>
                                      )}
                                    </td>
                                    <td
                                      data-label="Start / End Time"
                                      className="vehicle-time"
                                    >
                                      <small>Start</small>
                                      <strong>{date(l.starts_at)}</strong>
                                      <small>End</small>
                                      <strong>{date(l.ends_at)}</strong>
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
                                    <td
                                      data-label="SP / INCR"
                                      className="price-cell"
                                    >
                                      <strong>
                                        {isAdmin || l.show_start_price !== false
                                          ? rupees(l.starting_price)
                                          : 'Hidden'}
                                      </strong>
                                      <small>INCR {rupees(l.increment)}</small>
                                    </td>
                                    <td
                                      data-label="Current Price / Status"
                                      className="price-cell"
                                    >
                                      <strong className="money">
                                        {isAdmin ||
                                        l.show_current_price !== false
                                          ? rupees(l.current_bid)
                                          : 'Hidden'}
                                      </strong>
                                      <Badge status={l.status} />
                                      {l.result_status && (
                                        <span className="workflow-status">
                                          {l.result_status}
                                        </span>
                                      )}
                                      {l.is_mine && (
                                        <small className="text-success">
                                          {l.status === 'CLOSED'
                                            ? 'Highest bidder'
                                            : 'You are leading'}
                                        </small>
                                      )}
                                    </td>
                                    <td data-label="Bids">
                                      <button
                                        className="text-action"
                                        onClick={() => setDetailTab('bids')}
                                      >
                                        {l.bid_count} bids
                                      </button>
                                    </td>
                                    <td
                                      data-label={
                                        isAdmin ? 'Action' : 'Bid Details'
                                      }
                                    >
                                      {isAdmin ? (
                                        <>
                                          <strong>
                                            {l.status === 'CANCELLED'
                                              ? 'Cancelled (bids retained)'
                                              : l.status === 'CLOSED'
                                                ? l.winner_name ||
                                                  'Closed without bids'
                                                : l.bidder_name ||
                                                  'No bids yet'}
                                          </strong>
                                          <div className="event-actions">
                                            <WorkflowLotButton
                                              id={l.id}
                                              user={user}
                                              auctions={auctions}
                                              onSaved={afterWrite}
                                            />
                                            {l.status === 'OPEN' && (
                                              <button
                                                className="btn btn-outline-success btn-sm"
                                                onClick={() =>
                                                  openVehicle(l, true)
                                                }
                                              >
                                                Edit
                                              </button>
                                            )}
                                            <button
                                              className="btn btn-light btn-sm"
                                              onClick={() =>
                                                setDetailTab('bids')
                                              }
                                            >
                                              History
                                            </button>
                                          </div>
                                        </>
                                      ) : canBid ? (
                                        <form
                                          className="bid-form"
                                          onSubmit={(e) => {
                                            e.preventDefault();
                                            setPendingBid({
                                              lot: l,
                                              amount: paise(
                                                amounts[l.id] ??
                                                  String(minimum / 100),
                                              ),
                                              auto: !!autoModes[l.id],
                                            });
                                          }}
                                        >
                                          <label
                                            className="visually-hidden"
                                            htmlFor={`bid-${l.id}`}
                                          >
                                            Bid amount in rupees for{' '}
                                            {l.registration}
                                          </label>
                                          <div className="input-group input-group-sm">
                                            <button
                                              type="button"
                                              className="btn btn-light bid-step"
                                              aria-label={
                                                'Decrease bid for ' +
                                                l.registration
                                              }
                                              disabled={busy}
                                              onClick={() => stepBid(false)}
                                            >
                                              −
                                            </button>
                                            <span className="input-group-text">
                                              ₹
                                            </span>
                                            <input
                                              id={`bid-${l.id}`}
                                              aria-label={`Bid amount for ${l.registration}`}
                                              type="number"
                                              className="form-control"
                                              min={minimum / 100}
                                              step={l.increment / 100}
                                              max="1000000000"
                                              required
                                              value={
                                                amounts[l.id] ??
                                                String(minimum / 100)
                                              }
                                              onChange={(e) =>
                                                setAmounts((old) => ({
                                                  ...old,
                                                  [l.id]: e.target.value,
                                                }))
                                              }
                                            />
                                            <button
                                              type="button"
                                              className="btn btn-light bid-step"
                                              aria-label={
                                                'Increase bid for ' +
                                                l.registration
                                              }
                                              disabled={busy}
                                              onClick={() => stepBid(true)}
                                            >
                                              ＋
                                            </button>
                                            <button
                                              className="btn btn-success"
                                              disabled={busy}
                                            >
                                              Place Bid
                                            </button>
                                          </div>
                                          <small>Min. {rupees(minimum)}</small>
                                          {l.show_current_price !== false &&
                                            !l.max_bids && (
                                              <label className="auto-toggle">
                                                <input
                                                  type="checkbox"
                                                  checked={!!autoModes[l.id]}
                                                  onChange={(e) =>
                                                    setAutoModes({
                                                      ...autoModes,
                                                      [l.id]: e.target.checked,
                                                    })
                                                  }
                                                />{' '}
                                                Auto bid (maximum)
                                              </label>
                                            )}
                                          {l.auto_maximum && (
                                            <small>
                                              Your auto maximum:{' '}
                                              {rupees(l.auto_maximum)}{' '}
                                              <button
                                                type="button"
                                                className="watch-button"
                                                disabled={busy}
                                                onClick={() =>
                                                  void action(
                                                    () =>
                                                      api(
                                                        `/lots/${l.id}/auto/stop`,
                                                        'POST',
                                                      ),
                                                    'Automatic bidding stopped. Previously accepted bids remain binding.',
                                                  )
                                                }
                                              >
                                                Stop auto bidding
                                              </button>
                                            </small>
                                          )}
                                        </form>
                                      ) : l.status !== 'OPEN' ? (
                                        <span
                                          className={
                                            l.won
                                              ? 'result-won'
                                              : 'text-secondary'
                                          }
                                        >
                                          {l.status === 'CANCELLED'
                                            ? 'Cancelled'
                                            : l.won
                                              ? 'You are the highest bidder'
                                              : l.current_bid === null
                                                ? 'Closed without bids'
                                                : 'Auction closed'}
                                        </span>
                                      ) : (
                                        <small>
                                          {detail.auction.mode &&
                                          detail.auction.mode !== 'ONLINE'
                                            ? detail.auction.mode +
                                              ' auction: web bidding is disabled.'
                                            : 'Bidding requires a trained account and an open vehicle.'}
                                        </small>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                          </tbody>
                        </table>
                      </div>
                      <div className="table-footer">
                        <label>
                          Rows{' '}
                          <select
                            aria-label="Vehicles per page"
                            value={pageSize}
                            onChange={(e) =>
                              setPageSize(Number(e.target.value))
                            }
                          >
                            {[5, 10, 25, 50, 100].map((n) => (
                              <option key={n}>{n}</option>
                            ))}
                          </select>
                        </label>
                        <span>{visibleLots.length} vehicles</span>
                        <div>
                          <button
                            className="btn btn-light btn-sm"
                            disabled={vehiclePageSafe <= 1}
                            onClick={() => setVehiclePage(vehiclePageSafe - 1)}
                          >
                            ←
                          </button>
                          <span>{vehiclePageSafe}</span>
                          <button
                            className="btn btn-light btn-sm"
                            disabled={
                              vehiclePageSafe * pageSize >= visibleLots.length
                            }
                            onClick={() => setVehiclePage(vehiclePageSafe + 1)}
                          >
                            →
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="page-heading">
              <div>
                <span className="eyebrow text-success">
                  {section === 'users'
                    ? 'ACCOUNT MANAGEMENT'
                    : 'YOUR AUCTION WORKSPACE'}
                </span>
                <h1>
                  {section === 'users'
                    ? userGroups.find(([status]) => status === userStatus)?.[1]
                    : tab[0] + tab.slice(1).toLowerCase() + ' Auctions'}
                </h1>
                <p>
                  {section === 'users'
                    ? 'Manage accounts, permissions and participation.'
                    : 'Browse by auction status, seller, location and vehicle category.'}
                </p>
              </div>
              <div className="heading-actions">
                {isAdmin && section === 'users' && (
                  <button
                    className="btn btn-success"
                    onClick={() => setUserForm('new')}
                  >
                    + {userStatus === 'ADMIN' ? 'Add Admin User' : 'Add User'}
                  </button>
                )}
              </div>
            </div>

            <div
              className={
                'content-card data-list-card ' +
                (section === 'auctions' ? 'auction-list-card' : '')
              }
            >
              {section === 'auctions' && (
                <div className="entity-tabs">
                  <span className="active">
                    Insurance ({auctions.filter((a) => a.status === tab).length}
                    )
                  </span>
                </div>
              )}
              {section === 'auctions' && (
                <div className="list-filters">
                  {[
                    {
                      label: 'Sellers',
                      value: insurerFilter,
                      set: setInsurerFilter,
                      values: [...new Set(auctions.map((a) => a.insurer))],
                    },
                    {
                      label: 'Locations',
                      value: locationFilter,
                      set: setLocationFilter,
                      values: [...new Set(auctions.map((a) => a.location))],
                    },
                    {
                      label: 'Vehicle category',
                      value: categoryFilter,
                      set: setCategoryFilter,
                      values: ['2W', '3W', '4W', 'CV', 'CE', 'FE', 'Mixed'],
                    },
                  ].map((f) => (
                    <div key={f.label} className="field">
                      <label>{f.label}</label>
                      <details className="filter-dropdown">
                        <summary
                          aria-label={
                            f.label + ': ' + (f.value.join(', ') || 'All')
                          }
                        >
                          {f.value.length ? f.value.join(', ') : 'All'}
                        </summary>
                        <div className="filter-options">
                          <button type="button" onClick={() => f.set([])}>
                            Clear selection
                          </button>
                          {f.values.map((v) => (
                            <label key={v}>
                              <input
                                type="checkbox"
                                checked={f.value.includes(v)}
                                onChange={() =>
                                  f.set(
                                    f.value.includes(v)
                                      ? f.value.filter((x) => x !== v)
                                      : [...f.value, v],
                                  )
                                }
                              />
                              {v}
                            </label>
                          ))}
                        </div>
                      </details>
                    </div>
                  ))}
                  {tab === 'CLOSED' && (
                    <Field label="Archive">
                      <select
                        className="form-select"
                        value={archive}
                        onChange={(e) => setArchive(e.target.value)}
                      >
                        <option value="quarter">Current Quarter</option>
                        <option value="year">Current Year</option>
                        <option value="previous">Include Previous Year</option>
                        <option value="all">All</option>
                      </select>
                    </Field>
                  )}
                </div>
              )}
              <div className="table-toolbar">
                <div className="list-result-summary">
                  <span className="section-marker" />
                  {section === 'auctions'
                    ? 'Insurance auctions'
                    : userGroups.find(
                        ([status]) => status === userStatus,
                      )?.[1] || 'Users'}{' '}
                  <span className="text-secondary">({rows.length})</span>
                  <small>
                    {section === 'auctions'
                      ? 'All auction times are IST'
                      : 'Contact details, access and account status'}
                  </small>
                </div>
                <div className="toolbar-right">
                  {hasListFilters && (
                    <button
                      className="btn btn-light btn-sm"
                      onClick={clearListFilters}
                    >
                      Clear filters
                    </button>
                  )}
                  {isAdmin && section === 'users' && (
                    <a
                      className="btn btn-outline-success btn-sm"
                      href={
                        apiUrl('/users/export?status=' +
                        userStatus +
                        '&search=' +
                        encodeURIComponent(query))
                      }
                    >
                      ↓ Download Users
                    </a>
                  )}
                  <>
                    {section === 'auctions' && tab === 'CLOSED' && (
                      <select
                        className="form-select closed-search-select"
                        aria-label="Closed auction search field"
                        value={searchField}
                        onChange={(e) => {
                          setSearchField(e.target.value);
                          setQuery('');
                          setPage(1);
                        }}
                      >
                        <option value="">Select search field…</option>
                        {Object.entries(closedFields).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    )}
                    <label className="search-box">
                      <span aria-hidden="true">⌕</span>
                      <input
                        aria-label={
                          section === 'users'
                            ? 'Search users'
                            : 'Search auctions'
                        }
                        disabled={
                          section === 'auctions' &&
                          tab === 'CLOSED' &&
                          !searchField
                        }
                        placeholder={
                          section === 'users'
                            ? 'Search name, username, email or phone…'
                            : tab === 'CLOSED'
                              ? 'Select a field, then search…'
                              : 'Search auction, insurer or location…'
                        }
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </label>
                  </>
                  <button
                    className="btn btn-light btn-sm"
                    disabled={loading}
                    onClick={() => void refresh()}
                    aria-label="Refresh"
                  >
                    ↻
                  </button>
                </div>
              </div>
              <div className="table-responsive">
                {section === 'users' ? (
                  <table className="table user-list-table">
                    <thead>
                      <tr>
                        <th>User Name</th>
                        <th>
                          <button
                            className="sort-heading"
                            onClick={() => {
                              setSortKey('name');
                              setSortDesc(!sortDesc);
                            }}
                          >
                            Full Name ↕
                          </button>
                        </th>
                        <th>Mobile No</th>
                        <th>Email</th>
                        <th>State</th>
                        <th>Reg. Date</th>
                        <th>User Role</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers
                        .slice((safePage - 1) * pageSize, safePage * pageSize)
                        .map((u) => (
                          <tr key={u.id}>
                            <td data-label="User Name">
                              <button
                                className="auction-title"
                                onClick={() => setUserDetails(u.id)}
                              >
                                {u.username || u.email}
                              </button>
                            </td>
                            <td data-label="Full Name">{u.name}</td>
                            <td data-label="Mobile No">{u.phone || '—'}</td>
                            <td data-label="Email">{u.email}</td>
                            <td data-label="State">
                              {u.profile?.state || '—'}
                            </td>
                            <td data-label="Reg. Date">{date(u.created_at)}</td>
                            <td data-label="User Role">
                              {u.role.replaceAll('_', ' ')}
                            </td>
                            <td data-label="Status">
                              <button
                                className="status-action"
                                title="Change User Status"
                                onClick={() => setStatusUser(u)}
                              >
                                <Badge status={u.status} />
                              </button>
                            </td>
                            <td data-label="Actions">
                              <div className="event-actions">
                                <button
                                  className="btn btn-sm btn-outline-secondary"
                                  onClick={() => setUserForm(u)}
                                >
                                  Edit
                                </button>
                                <button
                                  className="icon-action"
                                  title="Change User Status"
                                  aria-label={'Change status for ' + u.name}
                                  onClick={() => setStatusUser(u)}
                                >
                                  ⇄
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                ) : (
                  <table className="table auction-list-table">
                    <thead>
                      <tr>
                        {isAdmin && <th>Event Id</th>}
                        <th>
                          <button
                            className="sort-heading"
                            onClick={() => {
                              setSortKey('title');
                              setSortDesc(!sortDesc);
                            }}
                          >
                            Event / CUG ↕
                          </button>
                        </th>
                        <th>Location</th>
                        <th>Start time</th>
                        <th>
                          <button
                            className="sort-heading"
                            onClick={() => {
                              setSortKey('ends_at');
                              setSortDesc(!sortDesc);
                            }}
                          >
                            Closing time ↕
                          </button>
                        </th>
                        <th>No. of vehicles</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAuctions
                        .slice((safePage - 1) * pageSize, safePage * pageSize)
                        .map((a) => (
                          <tr key={a.id}>
                            {isAdmin && (
                              <td data-label="Event Id">#{a.auction_number}</td>
                            )}
                            <td data-label="Event / CUG">
                              <button
                                className="auction-title"
                                onClick={() => void enterAuction(a.id)}
                              >
                                {a.title}
                              </button>
                              <small>{a.insurer}</small>
                              <span className="category-label">
                                {a.category || '4W'}
                              </span>
                            </td>
                            <td data-label="Location">{a.location}</td>
                            <td data-label="Start">{date(a.starts_at)}</td>
                            <td data-label="Close">
                              {date(a.ends_at)}
                              {a.status === 'LIVE' && (
                                <small>
                                  <Countdown until={a.ends_at} now={now} />
                                </small>
                              )}
                            </td>
                            <td data-label="Vehicles">
                              <strong>{a.lot_count}</strong>
                              <small>{a.bid_count} bids</small>
                            </td>
                            <td data-label="Status">
                              <Badge
                                status={a.cancelled_at ? 'CANCELLED' : a.status}
                              />
                            </td>
                            <td data-label="Action">
                              {isAdmin ? (
                                <EventActions
                                  auction={a}
                                  busy={busy}
                                  onEnter={() => openAuction(a.id)}
                                  onEdit={() => void editAuction(a)}
                                  onAdd={() => setOperationAuction(a)}
                                  onDone={afterWrite}
                                />
                              ) : (
                                <button
                                  className="btn btn-outline-success btn-sm"
                                  onClick={() => void enterAuction(a.id)}
                                >
                                  Enter
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
              {!rows.length && (
                <div className="empty-panel">
                  <div className="empty-icon">
                    {section === 'users' ? '◎' : '▱'}
                  </div>
                  <h3>
                    {loading
                      ? 'Loading…'
                      : hasListFilters
                        ? 'No matching results'
                        : section === 'users'
                          ? 'No users in this view'
                          : `No ${tab.toLowerCase()} auctions yet`}
                  </h3>
                  <p>
                    {hasListFilters
                      ? 'Try a different search or clear your filters to see more records.'
                      : section === 'auctions' && isAdmin
                        ? 'Schedule an insurance auction to add your vehicle inventory.'
                        : section === 'auctions'
                          ? 'Auctions will appear here when they are available.'
                          : 'Add a user or choose another status.'}
                  </p>
                  {hasListFilters && !loading && (
                    <button
                      className="btn btn-outline-success btn-sm"
                      onClick={clearListFilters}
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              )}
              <div className="table-footer">
                <label>
                  Rows{' '}
                  <select
                    aria-label="Rows per page"
                    value={pageSize}
                    onChange={(e) => setPageSize(Number(e.target.value))}
                  >
                    {[5, 10, 25, 50, 100].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <span>
                  Showing {rows.length ? (safePage - 1) * pageSize + 1 : 0}–
                  {Math.min(safePage * pageSize, rows.length)} of {rows.length}{' '}
                  {section === 'users' ? 'users' : 'auctions'}
                </span>
                <div>
                  <button
                    className="btn btn-sm btn-light"
                    disabled={safePage <= 1}
                    aria-label="Previous page"
                    onClick={() => setPage(safePage - 1)}
                  >
                    ←
                  </button>
                  <span className="page-number">{safePage}</span>
                  <button
                    className="btn btn-sm btn-light"
                    disabled={safePage * pageSize >= rows.length}
                    aria-label="Next page"
                    onClick={() => setPage(safePage + 1)}
                  >
                    →
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
        <footer className="site-footer">
          <Brand />
          <span>
            RETHINK <i>/</i> REVALUE <i>/</i> REUSE
          </span>
          <span>All displayed auction times are IST.</span>
        </footer>
      </main>
      {userForm && (
        <UserForm
          initialRole={userStatus === 'ADMIN' ? 'ADMIN' : 'BUYER'}
          user={userForm === 'new' ? undefined : userForm}
          onClose={() => setUserForm(null)}
          onSave={async (data) => {
            await api(
              userForm === 'new' ? '/users' : `/users/${userForm.id}`,
              userForm === 'new' ? 'POST' : 'PUT',
              data,
            );
            setUserForm(null);
            setNotice('User saved.');
            await afterWrite();
          }}
        />
      )}
      {operationAuction && (
        <AddVehicles
          auction={operationAuction}
          onClose={() => setOperationAuction(null)}
          onSaved={afterWrite}
        />
      )}
      {entryTerms && (
        <AuctionEntry
          key={entryTerms.auction.id}
          detail={entryTerms}
          onClose={() => {
            const a = entryTerms.auction;
            setEntryTerms(null);
            if (selected === a.id) navigate('auctions', a.status);
          }}
          onAgree={() => {
            const id = entryTerms.auction.id;
            reviewedEntries.current.add(id);
            setEntryTerms(null);
            openAuction(id);
          }}
        />
      )}
      {statusUser && (
        <UserStatus
          user={statusUser}
          auctions={auctions}
          onClose={() => setStatusUser(null)}
          onSaved={afterWrite}
        />
      )}
      {pendingBid && (
        <BidConfirmation
          {...pendingBid}
          busy={busy}
          onClose={() => setPendingBid(null)}
          onConfirm={() => {
            const bid = pendingBid;
            setPendingBid(null);
            if (buyerRoom) {
              const lot = detail?.lots.find(l => l.id === bid.lot.id);
              if (!lot || !detail || !roomBidAllowed(detail.auction, lot, user, Date.now() + offset) ||
                bid.amount < (lot.current_bid === null ? lot.starting_price : lot.current_bid + lot.increment) ||
                (bid.amount - lot.starting_price) % lot.increment !== 0 ||
                (bid.auto && (lot.show_current_price === false || !!lot.max_bids))) {
                setError('The lot changed. Review the current bid details before bidding.');
                return;
              }
            }
            void confirmBid(bid);
          }}
        />
      )}
      {addingVehicles && detail && (
        <AddVehicles
          auction={detail.auction}
          onClose={() => setAddingVehicles(false)}
          onSaved={afterWrite}
        />
      )}
      {userDetails && (
        <UserDetails
          id={userDetails}
          auctions={auctions}
          onClose={() => setUserDetails(null)}
        />
      )}
      {vehicleDetails && (
        <VehicleDetails
          lot={vehicleDetails}
          admin={canManageEvents}
          initialEdit={editingVehicle}
          onClose={() => setVehicleDetails(null)}
          onSaved={afterWrite}
        />
      )}
      {auctionForm && (
        <AuctionForm
          initial={auctionForm === 'new' ? undefined : auctionForm}
          onClose={() => setAuctionForm(null)}
          onSave={async (data, files) => {
            let saved: { id: string };
            if (auctionForm === 'new') {
              saved = await scheduleAuction(data, files);
            } else
              saved = await api<{ id: string }>(
                `/auctions/${auctionForm.auction.id}`,
                'PUT',
                data,
              );
            const id =
              auctionForm === 'new' ? saved.id : auctionForm.auction.id;
            setAuctionForm(null);
            for (const file of auctionForm === 'new' ? [] : files || []) {
              try {
                const form = new FormData();
                form.append('file', file);
                await api(
                  file.name.toLowerCase().endsWith('.zip')
                    ? '/auctions/' + id + '/images'
                    : '/files/auction/' + id,
                  'POST',
                  form,
                );
              } catch (e) {
                setError(
                  'Auction saved, but an attachment failed: ' +
                    (e as Error).message +
                    '. Use Link Images for ZIP photos or Terms & conditions for documents to retry the failed upload.',
                );
              }
            }
            setNotice(
              'Auction saved. It will start automatically at its scheduled time.',
            );
            await afterWrite();
          }}
        />
      )}
    </Shell>
  );
}
