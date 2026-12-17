# Frontend structure

`src/main.tsx` mounts the application. `src/app/` owns application state and navigation. `src/features/` groups authentication, users, auctions, imports and workflow modules. `src/shared/` contains common components, types and helpers. `src/styles/` preserves the global stylesheet. Tests live in `tests/`.

## Fetching and refresh ownership

`shared/api.ts` keeps cookies, session renewal, error handling, and transport cancellation. JSON GETs use the in-memory store in `shared/resources.ts`; writes and downloads are never cached. Components subscribe with `useResource` or `useResourceEffect`. Subscribe only while a page, dialog, or expandable section needs the data. Matching GETs share one request; leaving the last consumer cancels it. Login/logout and access changes clear private cached data. Nothing is persisted to browser storage.

| Data                                                           | Freshness / automatic refresh                                                                                                    |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Auction lists/details                                          | Reuse for 10 seconds; Auto reconciles visible live data every 60 seconds while connected, or every 10 seconds while disconnected |
| Finance                                                        | Reuse for 30 seconds; reconcile active summaries every 60 seconds and invalidate on exposure/payment/credit changes              |
| Other operational data                                         | Reuse for 30 seconds; refresh on relevant changes, stale focus, or manual action                                                 |
| Catalogs, calling assignments, insurer settings, file metadata | Reuse for five minutes; invalidate on changes                                                                                    |
| Active image imports                                           | Poll every 1.5 seconds; stop when completed/failed or the screen is hidden                                                       |

Auto is the default. Manual disables periodic auction/finance reconciliation but retains socket and focus updates. Explicit 10/20/30-second auction refresh options remain available. Background fetching pauses while hidden/offline; reconnect invalidates cached resources to recover missed events. Inactive cache entries expire after five minutes, with a maximum of 100 inactive entries. GET failures back off at 10/20/40/60 seconds, honoring Retry-After; authorization/client errors do not automatically retry.

`shared/resource-changes.ts` maps successful local mutations to affected GETs. Socket `changed` payloads provide `resources` and an optional `auctionId`; a resource ending in `$` matches one exact key, otherwise it matches that endpoint and its descendants. Legacy unscoped notifications conservatively invalidate active data. Events batch for 200 ms, bounded to 500 ms, and changes during a request queue one follow-up. Save callbacks use `refreshInvalidated`; explicit Refresh controls use `refreshActive`. Do not restore a global fetch-all interval or use response timestamps as dependency-driven refresh triggers.

The shared clock updates countdowns independently; surrounding auction controls rerender at start/end boundaries. Server-time offsets use the response's original receipt time so returning to cached data does not move the clock backward. Operations and management forms use lazy module boundaries; keep imports from those modules lazy or type-only.

## Verification

Run `npm.cmd test` and `npm.cmd run build` in this package. After building, `node scripts/fetching-browser-smoke.mjs` checks the production UI across all five roles with a local synthetic API, including idle requests, scoped events, buyer entry, finance isolation, and search debounce. It requires the sibling backend's installed Socket.IO dependency and Chrome (override its executable with `CHROME_PATH`). It uses a temporary profile and no application credentials or data. Its isolated headless Chromium process disables Chromium's sandbox for compatibility with the Windows execution environment; it visits only the local synthetic test server. This test does not establish deployed latency or live-provider behavior.
