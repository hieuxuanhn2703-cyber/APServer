---
name: pm-browser-verify
description: >-
  Runs real Chrome DevTools Protocol (CDP) cumulative browser verification for ProcessMonitoring
  (all 22 React routes, 8-role parity, worker CRUD, responsive 390x844/768x1024/1440x900, and
  console/SVG/network health) without Playwright CDN dependencies. Use after any frontend, API,
  or permission change.
---

# ProcessMonitoring Chrome CDP Browser Verification

## Prerequisites

1. MySQL (`MySQL80`) is running (`localhost:3306`, DB `process_monitoring`).
2. Django backend is running:
   ```powershell
   ..\virtualenv\Scripts\Activate.ps1
   python manage.py runserver
   ```
3. Vite React dev server is running:
   ```powershell
   cd frontend
   npm run dev
   ```
4. Local Google Chrome exists at `C:\Program Files\Google\Chrome\Application\chrome.exe`.
5. Active test accounts exist in MySQL (`worker_premium`, `worker_quanly`, `worker_ketoan`, `worker_kho`, `worker_a`, `worker_basic`, `worker_kcs`, `worker_ht` — note: `Working/auth_utils.py` compares `AppUser.password` directly, not MD5).

## Run Full Cumulative Parity Suite

Execute the bundled script (tested 10/10 PASS across all 8 roles and 22 React routes):

```powershell
node .agents/skills/pm-browser-verify/scripts/verify_full_parity.mjs
```

It writes a detailed JSON report to the OS temp dir (or configured `RESULTS_DIR` env var) and exits `0` cleanly after closing Chrome and deleting its temp profile.

## What It Checks

- `WLIST-01`..`WLIST-04`: Create (`POST 201`), navigate via `FormSuccessCard`, verify owner isolation, verify Edit modal preserves `mau`, verify stale color clears when changing `ma_hang`, edit (`PATCH 200`), delete (`DELETE 204`) with paginated total decrement check.
- `WLIST-05`: Cross-worker & manager access control across all 4 `/danh-sach` routes.
- `WLIST-RESP`: `390×844`, `768×1024`, `1440×900` (`documentElement.scrollWidth <= window.innerWidth`, mobile cards vs desktop table).
- `FULL-8-ROLE`: Landing path, `/` redirect, exact sidebar hrefs, allowed routes, and forbidden routes for all 8 roles.
- `FULL-MODULES`: Smoke render of all 22 migrated React routes.
- `LEGACY-SMOKE`: Legacy Django endpoints on `http://localhost:8000`.
- `FINAL-CONSOLE-NET`: `0` unexpected console errors, `0` React SVG warnings, `0` runtime exceptions, `0` unexpected network failures.

## Strict QA Rules (`browser-verifier`)

1. **Test Beyond Happy Path**: Exercise empty/whitespace/invalid/zero/negative/large numbers, Vietnamese Unicode text, stale dependent fields (`ma_hang` → `mau`), rapid double-click submits, refresh (`F5`), and Back/Forward navigation.
2. **Prove Real Persistence & Side Effects**: Assert actual HTTP status + response payload, **reload the page (`F5`)** to confirm MySQL persistence (not just React state), and verify derived changes (`Tổng X bản ghi`, `thanh_tien`, dashboard totals).
3. **Negative Security & Cross-User Checks**: Verify forbidden **direct URLs**, direct API calls (`403`/`404`), cross-owner record IDs, and logout → login user switching on the same tab (not just hidden sidebar links).
4. **Never Weaken Tests**: Keep assertions strict — never skip, relax, delete checks, or hardcode `PASS` to turn a red run green. Use `waitForSelector` / `waitForCondition` instead of blind `sleep()`.
5. **Reproducible Evidence & Redaction**: Every `FAIL` must report classification (`APP_BUG` / `TEST_ISSUE` / `ENV_ISSUE`), role, URL, repro steps, expected vs actual, HTTP/console/network errors, and DOM/screenshot evidence (never expose passwords/tokens).
6. **Zero Leftover DB Pollution**: Track synthetic IDs created during the run, delete them inside `try/finally`, and confirm counts return to baseline even when assertions fail.

## Writing New Test Checks

When testing a new feature or bug fix:
1. Copy the CDP helper pattern from [verify_full_parity.mjs](./scripts/verify_full_parity.mjs) to a scratch script (do not weaken existing assertions).
2. Always use `waitForSelector` / `waitForCondition` instead of fixed `sleep()` after navigation or modal opens (avoids cold Vite mount flakes).
3. Always wrap synthetic MySQL record creation in `try/finally` cleanup (`DELETE` via API or Django shell) so test DB stays tidy even when an assertion fails mid-run.
4. Do not re-run `manage.py test` or `npm run build` unless explicitly auditing; Dev runs those before handoff (focus QA strictly on real Chrome CDP E2E checks).
5. Classify every failure clearly as `APP_BUG` (send back to Dev), `TEST_ISSUE` (fix wait/selector/assertion in test script), or `ENV_ISSUE` (server/MySQL/account issue — stop and report).
6. Never print passwords in stdout or final reports.
7. Never fake PASS results; inspect actual DOM, network status/payload, console, and `scrollWidth`.
8. Read logged-in user name from DOM (`.worker-user-name` / `.topbar-right strong`), not `localStorage.getItem('pm_user')`.
