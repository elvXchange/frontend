import { useResourceEffect } from '../../shared/use-resource';
import { resources } from '../../shared/api';
import { scheduleAuction } from '../auctions/schedule-auction';
import { useState, useEffect } from 'react';
import { AuctionForm } from '../auctions/AuctionForm';
import { BlockedPan, LinkImages } from '../users/core';
import { ReferenceImages, WorkflowHub } from './workflow';
import {
  api,
  Modal,
  type Auction,
  type User,
} from '../../shared/components/shared';

export function OperationsPage({
  onScheduled,
  page,
  auctions,
  user,
}: {
  onScheduled: () => Promise<void>;
  page: string;
  auctions: Auction[];
  user: User;
}) {
  const [notice, setNotice] = useState('');
  const [formKey, setFormKey] = useState(0);
  if (page === 'Payment MIS' || page === 'RSD & Limits')
    return (
      <WorkflowHub
        user={user}
        auctions={auctions}
        onRefresh={onScheduled}
        tab={page}
        onTabChange={() => {}}
      />
    );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow text-success">OPERATIONS</span>
          <h1>{page}</h1>
          <p>
            {page === 'Schedule Auctions'
              ? 'Prepare an insurance auction, inventory and terms.'
              : page === 'Link Images'
                ? 'Match vehicle images to an auction and inventory.'
                : page.startsWith('Import ')
                  ? 'Select a workbook and review the import requirements.'
                  : page === 'Calling Master'
                    ? 'Assign vehicle categories, regions and sellers to an operations user.'
                    : page === 'Activity Logs'
                      ? 'Review workspace activity by operator, action and date.'
                      : 'Manage your insurance auction records.'}
          </p>
        </div>
      </div>
      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}
      {page === 'Schedule Auctions' ? (
        <>
          <p>Review the inventory and terms before scheduling.</p>
          <AuctionForm
            key={formKey}
            inline
            onClose={() => {
              setFormKey((k) => k + 1);
              setNotice('');
            }}
            onSave={async (data, files) => {
              if (
                !window.confirm(
                  'Schedule this auction with the displayed inventory and terms?',
                )
              )
                return;
              await scheduleAuction(data, files);
              setFormKey((key) => key + 1);
              setNotice('Auction scheduled.');
              await onScheduled();
            }}
          />
        </>
      ) : page === 'Link Images' ? (
        <>
          <LinkImages auctions={auctions} />
          <ReferenceImages auctions={auctions} user={user} />
        </>
      ) : page === 'Blocked PANs' ? (
        <BlockedPan />
      ) : page === 'Activity Logs' ? (
        <ActivityLogs />
      ) : page === 'Calling Master' ? (
        <CallingMaster />
      ) : page.startsWith('Import ') ? (
        <ImportPage page={page} />
      ) : (
        <CatalogPage key={page} page={page} editable={user.role === 'ADMIN'} />
      )}
    </>
  );
}

type CatalogRow = {
  id: string;
  name: string;
  code: string;
  detail: string;
  status: string;
};
function CatalogPage({ page, editable }: { page: string; editable: boolean }) {
  const [rows, setRows] = useState<CatalogRow[]>([]);
  const [busy, setBusy] = useState(false);
  useResourceEffect<CatalogRow[]>(
    '/operations/catalog/' + page,
    setRows,
    (e) => setError(e.message),
    { reset: () => setRows([]) },
  );
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CatalogRow | null>(null);
  const [error, setError] = useState('');
  const singular =
    page === 'Locations'
      ? 'Location'
      : page === 'Sellers'
        ? 'Seller'
        : 'Category';
  const filtered = rows.filter((r) =>
    `${r.name} ${r.code} ${r.detail}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  return (
    <>
      {error && !editing && <p role="alert">{error}</p>}
      <div className="content-card">
        <div className="table-toolbar">
          <strong>
            {page} ({rows.length})
          </strong>
          <div className="toolbar-right">
            <input
              className="form-control"
              aria-label={`Search ${page}`}
              placeholder={`Search ${page.toLowerCase()}…`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {editable && (
              <button
                className="btn btn-success"
                onClick={() => {
                  setError('');
                  setEditing({
                    id: crypto.randomUUID(),
                    name: '',
                    code: '',
                    detail: '',
                    status: 'Active',
                  });
                }}
              >
                + Add {singular}
              </button>
            )}
          </div>
        </div>
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>{singular}</th>
                <th>{page === 'Locations' ? 'State / Region' : 'Code'}</th>
                <th>{page === 'Sellers' ? 'Email' : 'Description'}</th>
                <th>Status</th>
                {editable && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>{row.name}</strong>
                  </td>
                  <td>{row.code || '—'}</td>
                  <td>{row.detail || '—'}</td>
                  <td>{row.status}</td>
                  {editable && (
                    <td>
                      <button
                        className="btn btn-sm btn-outline-success"
                        onClick={() => {
                          setError('');
                          setEditing({ ...row });
                        }}
                      >
                        Edit
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && (
          <div className="empty-panel">
            No {page.toLowerCase()} match this view.
          </div>
        )}
        <div className="table-footer">{filtered.length} records</div>
      </div>
      {editing && (
        <Modal title={`${singular}`} onClose={() => setEditing(null)}>
          <form
            className="form-grid"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                rows.some(
                  (r) =>
                    r.id !== editing.id &&
                    r.name.toLowerCase() === editing.name.trim().toLowerCase(),
                )
              ) {
                setError('This name is already in the list.');
                return;
              }
              setBusy(true);
              try {
                const saved = await api<CatalogRow>(
                  '/operations/catalog/' + page,
                  rows.some((r) => r.id === editing.id) ? 'PUT' : 'POST',
                  editing,
                );
                setRows((old) =>
                  [...old.filter((r) => r.id !== saved.id), saved].sort(
                    (a, b) => a.name.localeCompare(b.name),
                  ),
                );
                setEditing(null);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <label>
              {singular} name
              <input
                required
                maxLength={160}
                className="form-control"
                value={editing.name}
                onChange={(e) =>
                  setEditing({ ...editing, name: e.target.value })
                }
              />
            </label>
            <label>
              {page === 'Locations' ? 'State / Region' : 'Code'}
              <input
                maxLength={160}
                className="form-control"
                value={editing.code}
                onChange={(e) =>
                  setEditing({ ...editing, code: e.target.value })
                }
              />
            </label>
            <label>
              {page === 'Sellers' ? 'Email' : 'Description'}
              <input
                type={page === 'Sellers' ? 'email' : 'text'}
                maxLength={254}
                className="form-control"
                value={editing.detail}
                onChange={(e) =>
                  setEditing({ ...editing, detail: e.target.value })
                }
              />
            </label>
            <label>
              Status
              <select
                className="form-select"
                value={editing.status}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value })
                }
              >
                <option>Active</option>
                <option>Inactive</option>
              </select>
            </label>
            {error && (
              <p className="alert alert-danger" role="alert">
                {error}
              </p>
            )}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-light"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
              <button disabled={busy} className="btn btn-success">
                Save
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}

const importColumns = {
  'Import RSD': [
    'Buyer User Name',
    'Seller',
    'Amount INR',
    'Reference',
    'Request ID',
    'Remarks',
  ],
  'Import Adjustments': [
    'Buyer User Name',
    'Seller',
    'Amount INR',
    'Reference',
    'Request ID',
    'Remarks',
  ],
  'Import Credit Limit': [
    'Buyer User Name',
    'Seller',
    'Amount Limit INR',
    'Vehicle Limit',
    'Remarks',
  ],
};
function ImportPage({ page }: { page: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [remarks, setRemarks] = useState('');
  const [reviewed, setReviewed] = useState(false);
  const columns = importColumns[page as keyof typeof importColumns];
  return (
    <div className="content-card operations-import-page">
      <div className="form-section-label">{page} workbook</div>
      <p>
        Use one buyer and seller per row. Amounts must be entered in INR.
        {page === 'Import Adjustments' &&
          ' Adjustments reduce the available RSD balance.'}
      </p>
      <form
        className="form-grid"
        onSubmit={(e) => {
          e.preventDefault();
          setReviewed(true);
        }}
      >
        <label>
          Workbook (.xlsx or .csv)
          <input
            className="form-control"
            type="file"
            required
            accept=".xlsx,.csv"
            onChange={(e) => {
              setFile(e.target.files?.[0] || null);
              setReviewed(false);
            }}
          />
        </label>
        <label>
          Import remarks
          <input
            className="form-control"
            required
            minLength={3}
            maxLength={2000}
            value={remarks}
            onChange={(e) => {
              setRemarks(e.target.value);
              setReviewed(false);
            }}
          />
        </label>
        <div className="workflow-actions wide">
          <a
            className="btn btn-outline-success"
            href={
              'data:text/csv;charset=utf-8,' +
              encodeURIComponent(columns.join(',') + '\r\n')
            }
            download={`ELVXCHANGE-${page.toLowerCase().replaceAll(' ', '-')}-template.csv`}
          >
            Download CSV template
          </a>
          <button className="btn btn-success">Review selection</button>
        </div>
      </form>
      <div className="form-section-label">Required columns</div>
      <div className="table-responsive">
        <table className="table">
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={columns.length}>
                Your file rows will appear here after import validation is
                available.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {file && (
        <div className="operations-file-summary">
          <strong>{file.name}</strong>
          <span>{Math.ceil(file.size / 1024)} KB</span>
        </div>
      )}
      {reviewed && (
        <p className="alert alert-info" role="status">
          File selection reviewed. File contents have not been validated or
          imported.
        </p>
      )}
      <div className="form-actions">
        <span>Import processing is not connected yet.</span>
        <button className="btn btn-success" disabled>
          Import records
        </button>
      </div>
    </div>
  );
}

type CallingDraft = {
  categories: string[];
  locations: string[];
  sellers: string[];
};
function CallingMaster() {
  const [data, setData] = useState<{
    users: User[];
    categories: string[];
    locations: string[];
    sellers: string[];
  }>({ users: [], categories: [], locations: [], sellers: [] });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useResourceEffect<typeof data>('/operations/callers', setData, (e) =>
    setError(e.message),
  );
  const { users, locations, sellers, categories } = data;
  const [operator, setOperator] = useState('');
  const [drafts, setDrafts] = useState<Record<string, CallingDraft>>({});
  const [notice, setNotice] = useState('');
  const person = users.find((u) => u.id === operator);
  const selected = drafts[operator] || {
    categories: person?.categories || [],
    locations: person?.locations || [],
    sellers: person?.assigned_insurers || [],
  };
  return (
    <>
      {error && <p role="alert">{error}</p>}
      <div className="content-card operations-calling-page">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError('');
            setNotice('');
            try {
              await api('/operations/callers/' + operator, 'PUT', selected);
              setNotice('Calling assignment saved.');
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="table-toolbar">
            <label>
              Business entity
              <input className="form-control" readOnly value="Insurance" />
            </label>
            <label>
              Telecaller
              <select
                required
                className="form-select"
                value={operator}
                onChange={(e) => {
                  setOperator(e.target.value);
                  setNotice('');
                }}
              >
                <option value="">Select operations user…</option>
                {users
                  .filter((u) => u.role === 'BACKEND_OPERATIONS')
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <div className="operations-assignment-grid">
            {(
              [
                ['categories', 'Vehicle Type', categories],
                ['locations', 'Region / Locations', locations],
                ['sellers', 'Sellers', sellers],
              ] as const
            ).map(([key, label, values]) => (
              <fieldset key={key} disabled={!operator}>
                <legend>{label}</legend>
                <div>
                  {[...new Set([...values, ...selected[key]])].map((v) => (
                    <label key={v}>
                      <input
                        type="checkbox"
                        checked={selected[key].includes(v)}
                        onChange={(e) => {
                          setDrafts({
                            ...drafts,
                            [operator]: {
                              ...selected,
                              [key]: e.target.checked
                                ? [...selected[key], v]
                                : selected[key].filter((item) => item !== v),
                            },
                          });
                          setNotice('');
                        }}
                      />
                      {v}
                    </label>
                  ))}
                  {!values.length && <p>No records available.</p>}
                </div>
              </fieldset>
            ))}
          </div>
          {notice && (
            <p className="alert alert-success" role="status">
              {notice}
            </p>
          )}
          <div className="form-actions">
            <button className="btn btn-success" disabled={!operator || busy}>
              Save assignment
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

function ActivityLogs() {
  const [filters, setFilters] = useState({
    q: '',
    from: '',
    to: '',
    action: '',
  });
  const [offset, setOffset] = useState(0);
  type Row = {
    id: string;
    created_at: string;
    operator: string;
    action: string;
    entity_id: string;
  };
  const [data, setData] = useState<{ rows: Row[]; more: boolean }>({
    rows: [],
    more: false,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [applied, setApplied] = useState(filters);
  useEffect(() => {
    if (filters.q === applied.q && filters.action === applied.action) return;
    const timer = setTimeout(() => {
      setApplied(filters);
      setOffset(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [filters.q, filters.action, applied.q, applied.action]);
  const params = new URLSearchParams({ offset: String(offset) });
  for (const [key, value] of Object.entries({
    ...applied,
    from: filters.from,
    to: filters.to,
  }))
    if (value) params.set(key, value);
  const requestState = useResourceEffect<typeof data>(
    '/operations/activity?' + params,
    (value) => {
      setData(value);
      setError('');
    },
    (e) => setError(e.message),
    { reset: () => setData({ rows: [], more: false }) },
  );
  useEffect(() => setLoading(requestState.loading), [requestState.loading]);
  return (
    <div className="content-card">
      <div className="table-toolbar">
        {(['q', 'from', 'to', 'action'] as const).map((key) => (
          <label key={key}>
            {
              {
                q: 'Search activity',
                from: 'From',
                to: 'To',
                action: 'Exact action',
              }[key]
            }
            <input
              className="form-control"
              type={key === 'from' || key === 'to' ? 'date' : 'search'}
              value={filters[key]}
              onChange={(e) => {
                setFilters({ ...filters, [key]: e.target.value });
                if (key === 'from' || key === 'to') setOffset(0);
              }}
            />
          </label>
        ))}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : loading ? (
        <p>Loading activity?</p>
      ) : (
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                {['Date / Time', 'Operator', 'Action', 'Record'].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    {new Date(r.created_at).toLocaleString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}
                  </td>
                  <td>{r.operator}</td>
                  <td>{r.action}</td>
                  <td>{r.entity_id}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.rows.length && <p>No matching activity.</p>}
        </div>
      )}
      <div className="table-footer">
        <button
          disabled={loading || offset === 0}
          onClick={() => setOffset(offset - 50)}
        >
          Previous
        </button>
        <button
          disabled={loading || !!error || !data.more}
          onClick={() => setOffset(offset + 50)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
