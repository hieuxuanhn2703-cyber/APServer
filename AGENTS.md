# ProcessMonitoring — Project Agent Guide

This file is the single source of truth for AI agents working in `ProcessMonitoring` (Django 6.0.6 + DRF + JWT + MySQL backend with React 18 + Vite frontend).

## 1. Runtime & Commands

- **Backend Python venv**: `..\virtualenv\Scripts\python.exe` (Python 3.14; bare `python` on Windows PATH may resolve to Python 3.11 without Django).
- **Database**: MySQL (`process_monitoring`, host `localhost:3306`). Do not confuse with legacy `db.sqlite3`.
- **Servers**:
  - Backend: `..\virtualenv\Scripts\Activate.ps1; python manage.py runserver` → `http://127.0.0.1:8000`
  - Frontend: `cd frontend; npm run dev` → `http://localhost:5173` (proxies `/api` to `8000`)
- **Validation commands**:
  - `..\virtualenv\Scripts\python.exe manage.py check`
  - `..\virtualenv\Scripts\python.exe manage.py makemigrations --check --dry-run`
  - `..\virtualenv\Scripts\python.exe manage.py test` (API + service tests)
  - `cd frontend; npm run build`

## 2. Core Architectural Rules

- **Backend is authoritative**: Django enforces business logic, validation, ownership (`nguoi_nhap` from `request.user`), and permissions. Never send `nguoi_nhap` from React.
- **No accidental schema changes**: Do not modify `models.py` or create migrations unless explicitly required and approved.
- **React SPA + DRF API only**: Legacy Django UI (`templates/`, `static/`, `views.py`, `forms.py`, `urls.py`, `middleware.py`) has been removed. Registration (`/register` -> `POST /api/v1/auth/register/`), Excel exports (`/api/v1/{working,accounting}/exports/...` via JWT blob download), and Excel-style column filtering (`ExcelColumnFilter.jsx` + `filter-options`) run entirely through React + DRF.
- **No unapproved libraries**: Do not introduce Tailwind, Bootstrap, MUI, Redux, Zustand, MobX, Formik, or TanStack Query. Reuse existing hooks, context (`AuthContext`), vanilla CSS, and shared worker components.
- **Maintain `lesson_learn/README.md` (in English)**: Every time a real bug is discovered and fixed, append the symptom, root cause, fix, and prevention rule to `lesson_learn/README.md` in **English**.

## 3. Authoritative 8-Role Parity Matrix (Matches `localhost:8000`)

| Role | Landing (`/`) | Sidebar Sections / Links | Forbidden Areas |
| :--- | :--- | :--- | :--- |
| `PREMIUM` | `/dashboard` | Reports (`Tổng hợp dữ liệu` `/dashboard?tab=cut`, `Theo dõi Đơn hàng` `/dashboard?tab=tracking`, `Trả hàng lỗi & Lấy mẫu` `/working/ngoai-le`), Inventory (`Tổng Hợp`, `Lịch Sử Nhập`, `Lịch Sử Xuất`), Accounting (4 pages), Admin (`Quản lý Mã hàng` `/config`, `Quản lý Tài khoản` `/manage-accounts`) | Sidebar hides `Quy Trình Sản Xuất` data entry links & `/inventory/nhap`; Inventory API blocks `POST` (`403`, view/edit/delete only); exception tickets block create/edit/delete (`403`, receive only) |
| `QUAN_LY` | `/dashboard` | Reports (3 links), Production (4 forms), Inventory (all 4 incl. `/inventory/nhap`), Admin (`/config`) | No Accounting (`/accounting*` incl. `ProductPrice` GET → `403`), no `/manage-accounts` (`403`), exception tickets block create/edit/delete (`403`, receive only) |
| `KE_TOAN` | `/accounting` | Reports (`Tổng hợp dữ liệu`, `Theo dõi Đơn hàng`), Inventory (3 links, no `/inventory/nhap`), Accounting (4 pages), Admin (`/config`) | No `/working/*` UI routes (read-only raw list/retrieve API allowed for dashboard parity), no `/manage-accounts` (`403`), Inventory API allows `GET` + `PUT`/`PATCH` ONLY (blocks `POST` & `DELETE` → `403`) |
| `KHO` | `/inventory` | Inventory (all 4 incl. `/inventory/nhap`) | No `/dashboard`, `/accounting*` (incl. `ProductPrice` GET → `403`), `/config`, `/manage-accounts`, `/working/*`; cannot edit/delete Inventory history (`403`) |
| `NHA_CAT` | `/working/to-cat` | `Báo Cáo Tổ Cắt` (+ `/danh-sach`) | Own Cut list read-only (`403` on self `PATCH`/`DELETE` — only `QUAN_LY`/`PREMIUM` edit/delete); no other forms/dashboards |
| `BASIC` | `/working/san-xuat` | `Báo Cáo Sản Xuất` (+ `/danh-sach`) | Own Process list read-only (`403` on self `PATCH`/`DELETE` — only `QUAN_LY`/`PREMIUM` edit/delete); no other forms/dashboards |
| `KCS` | `/working/kcs` | `Báo Cáo KCS` (+ `/danh-sach`) | Own KCS list read-only (`403` on self `PATCH`/`DELETE` — only `QUAN_LY`/`PREMIUM` edit/delete); no other forms/dashboards |
| `HOAN_THIEN` | `/working/hoan-thien` | `Báo Cáo Hoàn Thiện` (+ `/danh-sach`), `Trả Hàng / Lấy Mẫu` (`/working/ngoai-le` create & receive) | Own Finishing list read-only (`403` on self `PATCH`/`DELETE`, and `403` on ticket `PATCH`/`DELETE` — only `QUAN_LY`/`PREMIUM` edit/delete stage reports); no other forms/dashboards |

All 8 roles have `Đổi MK` (`/change-password` → `POST /api/v1/auth/change-password/`) and `Đăng xuất` (clearing router `state`) in the sidebar footer.

## 4. Known Traps (Must Check on Every Change)

1. **Double-submit prevention**: Always guard form/modal submits with a synchronous `useRef` flag (`isSubmittingRef` / `isSavingRef` / `isDeletingRef`), not just React `useState`.
2. **Async `useEffect` mount guard**: Components validating pre-populated edit props against async config (e.g. `ProductColorCascade`) must return early while `loading || error || Object.keys(cascade).length === 0`.
3. **JSX SVG attributes**: Always use camelCase (`strokeWidth`, `strokeLinecap`, `strokeLinejoin`).
4. **DRF `ModelSerializer` edge cases**:
   - `ExportReport.save()` only computes `thanh_tien` when empty — recalculate in serializer `create()`/`update()`.
   - `ProcessReport.size` is `null=False` with no default — always send `size: 'N/A'`.
   - `ProductPriceViewSet` is restricted to `IsAccountingTeam` (`KE_TOAN`, `PREMIUM`) for both reads and writes.
   - `parse_date_range` (`Working/services.py`) must be used for `DateTimeField` `start_date`/`end_date` filtering (returns `400` on invalid dates).
   - Catch `ProtectedError` on `AppUserViewSet.destroy()` and return HTTP `400`.
5. **Auth format**: `Working/auth_utils.py::verify_credentials()` compares `AppUser.password` directly (exact match, not MD5 — do not trust legacy `activate_users.py`).
6. **Pagination**: DRF `PAGE_SIZE = 20`. Client list/dropdown lookups needing full sets must fetch all pages (or use `/api/v1/working/config/cascade/`).

## 5. Risk-Based Verification & Dev/QA Workflow

Choose the smallest workflow that matches the change's risk:

| Tier | Scope | Execution & Gate |
| :--- | :--- | :--- |
| **Tier 1 (Low)** | Copy, CSS, minor single-component UI tweak (no API/auth/shared code) | **1 agent**: edit → `npm run build` → targeted visual/DOM check on affected view |
| **Tier 2 (Medium)** | Single-module feature or bug fix (isolated form, list, or endpoint) | **1 Dev**: edit + unit/API tests (`APITestCase` for business logic/permissions) + `check`/`makemigrations --check --dry-run`/`test`/`npm run build` → run `verify_full_parity.mjs` if touching shared flows; spawn `browser-verifier` only if new UI E2E checks are needed |
| **Tier 3 (High)** | Role/permission changes (8-role matrix), Auth, `Sidebar`, Router, shared API/serializers, or shared components (`ProductColorCascade`, `useWorkerForm`, etc.) | **Mandatory 2-agent split** + new targeted checks + full `verify_full_parity.mjs` (8 roles, 22 routes) |

### Role Separation & Handoff Contract (Tier 2/3 with 2 Agents)
1. **`code-updater` (Dev)**: Reads relevant rules, `lesson_learn/README.md`, and existing/legacy code; makes the minimal change; adds `APITestCase` coverage for business logic, validation, pagination, and `403`/permission rules; runs `manage.py check`, `makemigrations --check --dry-run`, `manage.py test`, and `npm run build` **before** handing off; updates `lesson_learn/README.md` when fixing a real bug.
2. **`browser-verifier` (QA)**: Never modifies application code. Focuses strictly on real Chrome CDP E2E verification (via skill `pm-browser-verify`, no duplicate `manage.py test`/`npm run build` runs unless explicitly auditing): acceptance criteria, cumulative regression, responsive (`390×844`, `768×1024`, `1440×900`), `0` console/SVG/network errors, double-submit/async races, and `try/finally` cleanup of synthetic MySQL records.
3. **Acceptance Criteria & Classification**: Define brief AC before coding/testing. QA reports exact `PASS`/`FAIL` with evidence (URL, HTTP status, console/DOM/screenshot) and classifies every failure as:
   - `APP_BUG` → return to Dev to fix application code.
   - `TEST_ISSUE` → QA fixes the test script/wait/assertion (do not change app code).
   - `ENV_ISSUE` → report immediately (server/MySQL/account issue; do not change app code).
4. **Loop cap**: Maximum **3 Dev ↔ QA cycles**. If still failing after 3 rounds, stop and escalate to the user with exact logs.

### Dev Rules (`code-updater`)
Always follow the full always-on rule in `.agents/rules/coding-guidelines.md` (applies to **every** code analysis/update, regardless of task or tier):
1. **Think Before Coding**: Don't assume. Don't hide confusion. Surface tradeoffs (schema, permission, legacy parity).
2. **Simplicity First**: Minimum code that solves the problem. Nothing speculative.
3. **Surgical Changes**: Touch only what you must. Clean up only your own mess. Every changed line traces directly to the request.
4. **Goal-Driven Execution**: Define success criteria (`[Step] → verify: [check]`). Loop until verified (within the loop cap).

### QA Rules (`browser-verifier`)
1. **Test Beyond Happy Path**: Cover empty/whitespace/invalid/zero/negative/large inputs, Unicode Vietnamese text, stale dependent fields (`ma_hang` → `mau`), double-click rapid submits, and page refresh (`F5`) / Back-Forward navigation.
2. **Verify Real Persistence & Side Effects**: Assert exact HTTP status + payload, **reload the page** to prove MySQL persistence (not just React state), and confirm derived effects (e.g., paginated `Tổng X bản ghi`, `thanh_tien` recalculation, dashboard totals).
3. **Negative Access & Ownership Tests**: Don't check sidebar links alone — test forbidden **direct URLs**, direct API calls (`403`/`404`), cross-owner record IDs, and logout → login user switching on the same tab.
4. **Zero Assertion Weakening & Determinism**: Wait on real DOM/network conditions (no blind `sleep()`), keep tests repeatable, and **never weaken, skip, or hardcode `PASS`** to make a failing run green.
5. **Evidence-Backed Reports & Clean DB**: Every `FAIL` must include role, URL, repro steps, expected vs actual, HTTP/console/network details, and DOM/screenshot proof (redact passwords/tokens). Confirm synthetic MySQL records are deleted via `try/finally` and baseline counts are restored.
