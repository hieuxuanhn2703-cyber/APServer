# Lesson Learn — Debugging & Migration Knowledge Base

A log of real bugs encountered while debugging, migrating Django → React, and running browser verification in `ProcessMonitoring`.

> **Language Rule**: Always write and update entries in this file in **English**.

---

## 1. Python Environment & Virtualenv (`ModuleNotFoundError: No module named 'django'` / `'rest_framework'`)
- **Symptom**:
  - Running `python manage.py runserver` from the project root raised `No module named 'django'`.
  - After activating `..\virtualenv\Scripts\Activate.ps1`, running `python manage.py runserver` raised `No module named 'rest_framework'`.
- **Root Cause**:
  1. On Windows `PATH`, `Python311` appeared before `Python314` and `manage.py` uses `#!/usr/bin/env python`, so running `python` or `py manage.py ...` without activating the venv fell back to the bare Python 3.11 interpreter.
  2. The `..\virtualenv` environment (`include-system-site-packages = false`) only had `Django`, `mysqlclient`, and `openpyxl`, missing the API packages (`djangorestframework`, `django-cors-headers`, `djangorestframework-simplejwt`, `django-filter`).
  3. `requirements.txt` had a concatenated line (`tzdata==2026.2djangorestframework==3.18.0`) and was missing `django-filter==26.1`.
- **Fix**:
  - Always activate `..\virtualenv\Scripts\Activate.ps1` before running Django commands (or invoke `..\virtualenv\Scripts\python.exe` directly).
  - Fixed `requirements.txt`, installed all 4 missing API packages into `..\virtualenv`, and verified with `python -m pip check` and `python manage.py check`.

---

## 2. Frontend Vite Fails to Start (`'vite' is not recognized`)
- **Symptom**: Running `npm run dev` or `npm run build` in `frontend/` failed with `'vite' is not recognized as an internal or external command`.
- **Root Cause**: `frontend/node_modules` had not been installed yet.
- **Fix**: Run `npm install` inside `frontend/` before running `npm run dev` or `npm run build`.

---

## 3. React Double-Click Still Sends 2 POST Requests Despite `if (isSubmitting) return;` (`CUT-10`)
- **Symptom**: Rapidly double-clicking the submit button (`btn.click(); btn.click();`) sent 2 consecutive `POST /api/v1/working/reports/cut/` requests (`[201, 201]`).
- **Root Cause**: `isSubmitting` in `useWorkerForm` is React state (`useState`). After `setIsSubmitting(true)` runs on the first click, React has not synchronously re-rendered yet, so the second click still reads the stale closure `isSubmitting === false`.
- **Fix**: Added a synchronous `const isSubmittingRef = useRef(false);` lock in `frontend/src/hooks/useWorkerForm.js`, checked `if (isSubmittingRef.current || isSubmitting) return;`, set `isSubmittingRef.current = true` immediately before `setIsSubmitting(true)`, and reset it to `false` inside `finally` and `resetForm`.
- **Prevention**: Every double-submit guard in UI code must use a synchronous `useRef` lock alongside `useState` (never rely solely on React state or `disabled` after re-render).

---

## 4. React Console Errors from Kebab-Case SVG Attributes (`FormErrorSummary.jsx`)
- **Symptom**: Whenever the error banner rendered, the console emitted 3 warnings/errors:
  - `Invalid DOM property 'stroke-width'. Did you mean 'strokeWidth'?`
  - `Invalid DOM property 'stroke-linecap'. Did you mean 'strokeLinecap'?`
  - `Invalid DOM property 'stroke-linejoin'. Did you mean 'strokeLinejoin'?`
- **Root Cause**: Raw HTML SVG attributes (`stroke-width`, `stroke-linecap`, `stroke-linejoin`) were copied directly into JSX.
- **Fix**: Converted all SVG attributes in JSX to camelCase (`strokeWidth`, `strokeLinecap`, `strokeLinejoin`) and added the `PreToolUse` hook `.agents/scripts/check_jsx_svg.mjs` to block kebab-case SVG props in `frontend/src/**/*.jsx`.

---

## 5. Browser Automation Must Not Trust Hardcoded "PASS" Output
- **Symptom**:
  - Playwright failed to download browser drivers (`HTTP 404` from CDN), while the old `verify_browser.py` printed hardcoded `PASS` results for `CUT-08..11` without checking network requests/payloads and only opened `/login` for responsive checks.
  - `ProcessMonitoring_Django_React_Migration_Summary.md` previously documented the legacy Cut URL as `/working/cut/`, while the real route in `Working/urls.py` (mounted at `""`) is `/cut/`.
- **Fix**:
  - Reuse local Google Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`) via Chrome DevTools Protocol (CDP) with plain Node.js (`WebSocket` + `fetch`), avoiding Playwright CDN dependencies.
  - Every browser check must inspect real DOM state, network payloads, HTTP status codes, console errors, runtime exceptions, and `scrollWidth <= innerWidth` on the target route.
  - Run cumulative regression across previously migrated modules whenever adding new features.

---

## 6. HTTP 401 on Test Account Login Due to `AppUser.password` Format & Wrong DB (`activate_users.py` vs `Working/auth_utils.py`)
- **Symptom**: Newly seeded test accounts (`worker_basic`, `worker_ht`, `worker_quanly`, `worker_premium`) returned HTTP `401` on `POST /api/v1/auth/token/`, while `worker_a` and `worker_kcs` logged in normally.
- **Root Cause**:
  1. `Working/auth_utils.py` (`verify_credentials`) performs a direct exact match: `AppUser.objects.get(account=account, password=password)`.
  2. The legacy `activate_users.py` script hashed passwords with `hashlib.md5(...).hexdigest()` (32-char hex string), which mismatched `verify_credentials` when the client sent the raw password.
  3. The active database configured in `ProcessMonitoring/settings.py` is MySQL (`process_monitoring`), not `db.sqlite3`.
- **Fix**:
  - Kept `Working/auth_utils.py` unchanged.
  - Updated only the 4 test accounts in MySQL `process_monitoring` via `manage.py shell` so `AppUser.password` matched the format expected by `verify_credentials`, without touching real accounts.
  - Confirmed `verify_credentials` and `POST /api/v1/auth/token/` return `200` for all test accounts.
- **Prevention**: Always check `Working/auth_utils.py` and `DATABASES` in `ProcessMonitoring/settings.py` before seeding test users; avoid running stale MD5 scripts or editing `db.sqlite3`.

---

## 7. Switching Accounts on the Same Tab Redirected User B into User A's Route (`Sidebar.jsx` & `ProtectedRoute.jsx`)
- **Symptom**: User A (e.g., `BASIC` on `/working/san-xuat`) clicked Logout in `Sidebar`, then User B (e.g., `NHA_CAT` or `KCS`) logged in on the same tab and was redirected straight to `/working/san-xuat` (`Unauthorized`) instead of User B's default home page.
- **Root Cause**: `Sidebar.jsx::handleLogout` only called `logout()` without explicitly navigating to `/login`. When `isAuthenticated` became `false`, `ProtectedRoute` redirected to `/login` with `state={{ from: location }}`, so `LoginPage` sent User B back to User A's previous route.
- **Fix**: Updated `frontend/src/components/layout/Sidebar.jsx` to call `navigate('/login', { replace: true, state: null })` inside `handleLogout` right after `logout()`.
- **Prevention**: Always explicitly navigate to `/login` with `state: null` on user-initiated logout; only preserve `state={{ from: location }}` when an unauthenticated user hits a protected URL directly.

---

## 8. Filtering a `DateTimeField` with `created_at__lte=YYYY-MM-DD` Drops Same-Day Records (`Working/api/views.py`)
- **Symptom**: Calling report APIs with `end_date=YYYY-MM-DD` excluded records created later that same day (after `00:00:00`).
- **Root Cause**: `BaseTrackingViewSet.get_queryset` (and exception report viewsets) filtered `qs.filter(created_at__lte=end_date)` directly on a `DateTimeField`. Django interpreted a bare `YYYY-MM-DD` string as `YYYY-MM-DD 00:00:00`, dropping records created after midnight.
- **Prevention**: Use timezone-aware `parse_date_range` (`Working/services.py`) combining `datetime.time.min` / `datetime.time.max` with `timezone.make_aware()` whenever filtering a `DateTimeField` by date string.

---

## 9. Role Permission Drift Between Legacy Django (`localhost:8000`) and DRF/React (`Phase A`)
- **Symptom**: Initially, `QUAN_LY` was mistakenly allowed into Accounting (`IsAccountingTeam`) and account management (`AppUserViewSet`); `KE_TOAN` lacked product-config write access and was redirected to `/dashboard` instead of `/accounting`; React `/accounting` and `/inventory` lacked `<ProtectedRoute allowedRoles={...}>`.
- **Root Cause**: DRF/React permissions were not cross-checked line-by-line against legacy Django views and `sidebar.html`.
- **Fix**:
  - Restricted `IsAccountingTeam` and `/accounting/*` to `['KE_TOAN', 'PREMIUM']`.
  - Added `IsPremiumAdmin` (`role == 'PREMIUM'`) on `AppUserViewSet`; allowed config writes (`ProductViewSet`, `ProductColorViewSet`, `ProductSizeViewSet`) for `IsProductionDashboardViewer` (`['PREMIUM', 'QUAN_LY', 'KE_TOAN']`).
  - Updated `HomeRedirect` (`KE_TOAN` -> `/accounting`), wrapped `/accounting` and `/inventory` in `ProtectedRoute`, and aligned `Sidebar.jsx`.
- **Prevention**: Audit every permission/routing change against legacy views and write both positive (`200`/`201`) and negative (`403`) tests per role.

---

## 10. `ExportReport.save()` Only Computed `thanh_tien` When Empty (`Accounting/models.py`)
- **Symptom**: Updating `so_luong_xuat` or `don_gia` via `PATCH` on an existing `ExportReport` left `thanh_tien` stale.
- **Root Cause**: `ExportReport.save()` guarded with `if not self.thanh_tien and self.so_luong_xuat and self.don_gia`, so it only computed on initial creation.
- **Fix**: Updated `Accounting/api/serializers.py::ExportReportSerializer` to look up `ProductPrice.don_gia` on `create()` when omitted and explicitly recalculate `thanh_tien = so_luong_xuat * don_gia` in both `create()` and `update()`.
- **Prevention**: Never rely on `if not self.computed_field` inside `Model.save()` for `PATCH`/`PUT`; explicitly recompute derived fields in serializer `update()`.

---

## 11. Missing `ProductPrice` Rows for New `ProductColor`s & Current-Month Fallback in `get_team_revenue_data` (`Phase B`)
- **Symptom**:
  - Newly added `ProductColor` rows without a `ProductPrice` record did not appear in `GET /api/v1/accounting/prices/`.
  - Calling `GET /api/v1/accounting/team-revenue/` with no query params defaulted to the current month instead of returning all-time data.
- **Root Cause**:
  1. Legacy `price_management_view` called `get_or_create(product_color=pc)` for every `ProductColor`, whereas `ProductPriceViewSet` only queried existing `ProductPrice` rows.
  2. `Accounting/services.py::get_team_revenue_data` checked `has_filter_params` across `tu_ngay`, `den_ngay`, `xuong`, `to`, `ma_hang`, `thang`.
- **Fix**:
  - Overrode `ProductPriceViewSet.list()` to ensure missing `ProductPrice` rows exist for `ProductColor.objects.filter(price__isnull=True)`.
  - Passed explicit `?tu_ngay=` from `frontend/src/api/accounting.js::getTeamRevenue` when `allTime === true`.
- **Prevention**: Verify default query-param semantics (`allTime` vs `currentMonth`) and ensure secondary list endpoints stay synced with newly created parent rows.

---

## 12. `ProductColorCascade` Mount Race Cleared Pre-Populated Edit Color & Cold Vite Mount Flakes (`Phase E`)
- **Symptom**:
  - Opening the Edit modal in `WorkerReportListPage.jsx` for an existing record (`ma_hang: "A101"`, `mau: "Đỏ"`) and clicking Save failed with `"Vui lòng chọn màu sắc."`.
  - Browser tests immediately checking selectors after cold Vite startup could fail before the module mounted.
- **Root Cause**:
  1. `ProductColorCascade.jsx` initializes `cascade = {}` with `loading = true`. Its validation `useEffect` fired on mount while `cascade` was empty (`cascade['A101']` was `undefined`), calling `onChangeColor('')` and wiping `mau`.
  2. Vite transforms modules on demand during cold start.
- **Fix**:
  - Added `if (loading || error || Object.keys(cascade).length === 0) return;` at the top of the `useEffect` in `ProductColorCascade.jsx` (with `loading`, `error` in the dependency array).
  - Used `waitForSelector` / `waitForCondition` in browser scripts instead of immediate assertions.
- **Prevention**: Any `useEffect` validating or clearing form fields against async data must return early while `loading`, `error`, or empty data is still pending.

---

## 13. Browser Test Assertion Traps on Paginated Lists & Auth State (`Phase E`)
- **Symptom**:
  1. Reading `localStorage.getItem('pm_user')` returned `null`.
  2. Asserting `tbody tr` count decreased from `20` to `19` after deleting 1 row failed when the dataset had >= 21 rows.
- **Root Cause**:
  1. `AuthContext` keeps `user` in React state (loaded from `GET /api/v1/auth/me/`); only JWT tokens are stored in `localStorage`.
  2. DRF uses `'PAGE_SIZE': 20`, so deleting 1 row on page 1 pulls row #21 onto page 1, keeping 20 visible rows.
- **Prevention**:
  - Read the active user's display name/role from the DOM (`.worker-user-name`, `.topbar-right strong`, `.user-name`, `.user-role-badge`).
  - Verify deletion on paginated lists by checking the `#id` in the success banner and confirming the `Tổng X bản ghi` total decremented by 1.

---

## 14. Security, Permission, Pagination & Test-Script Issues Found in Full Audit (`2026-12-19`)
- **Symptoms & Root Causes**:
  1. **Cross-user Excel data leak** in 3 legacy exports (`finishing_export_excel_view`, `kcs_export_excel_view`, `cut_export_excel_view`): queried `.all()` without filtering `nguoi_nhap=current_user` for worker roles.
  2. **Legacy `/register/` rejected `KE_TOAN`**: `register.html` included `KE_TOAN`, but `Working/views.py` omitted it from the whitelist.
  3. **Legacy inventory delete via HTTP `GET` (CSRF bypass)** in `Inventory/views.py` and **open redirects** missing `url_has_allowed_host_and_scheme`.
  4. **`ProductPriceViewSet` exposed prices to all 8 roles & wrote to DB on `GET`**: `get_permissions()` returned `[IsAppUser()]` for `list`/`retrieve`; old test used invalid role `'TO_TRUONG'`.
  5. **Inventory permission mismatch**: `PREMIUM` and `KE_TOAN` could still `POST` on API, `/inventory/nhap`, and legacy views.
  6. **Pagination & UI bugs**: `?page_size=1000` silently ignored by DRF, broken `/accounting/team-revenue/` link (404), unproxied Excel URLs, missing `favicon.svg` (404), `PaymentModal` wiping `successMessage` on parent refresh, deleting the last row on `page > 1` causing DRF 404, missing `useRef` locks in 5 screens, `end_date` `00:00:00` truncation + `500`, N+1 in `CascadeConfigAPIView` (`.order_by('name')` broke `prefetch_related` cache), and UTC `toISOString().split('T')[0]` date shift (00:00–06:59 Vietnam time).
  7. **Repo/tooling hygiene**: UTF-16LE BOM `requirements.txt` with 19 stale packages and missing `PyJWT`, missing root `.gitignore` tracking 97 `.pyc` files, and `verify_full_parity.mjs` calling `process.exit(0)` unconditionally without `try/finally` DB cleanup or `F5` reload checks.
- **Fix**: Resolved all P0 + P1 + P2 items (keeping `settings.py` secrets/CORS/DEBUG, `models.py`/migrations, plaintext passwords, and `CASCADE` unchanged per user decision); added real permission/validation tests; added root `.gitignore`, untracked 97 `.pyc` files, normalized `requirements.txt` to UTF-8, removed dead files/scripts, upgraded `verify_full_parity.mjs`, and synced `.agents/` + `docs/` + `README.md`.
- **Prevention**:
  - Never use `?page_size=1000` when DRF `page_size_query_param` is unset; use `fetchAllPages`.
  - Protect destructive legacy delete views with `@require_POST` and validate `next`/`HTTP_REFERER` redirects with `url_has_allowed_host_and_scheme()`.
  - Never chain `.order_by()` onto a `prefetch_related` manager — sort in Python to avoid N+1 queries.
  - QA scripts must never hardcode `process.exit(0)`, must clean up synthetic DB rows inside `try/finally`, and must reload (`F5`) to prove real persistence.

---

## 15. White-on-White `Mã hàng` / `Màu` Sticky Headers (`OrderTrackingTable`) & Duplicate `Nhật Ký Làm Việc` Menu
- **Symptom**:
  1. In the Production Tracking / Summary tables, `Mã hàng`, `Màu` (and `Người nhập` in the activity table) rendered invisible white text (`#ffffff`) on a white background (`#ffffff`).
  2. For `QUAN_LY`, the sidebar showed a **Nhật Ký Làm Việc** (`/working`) link displaying the same content as **Báo Cáo Tổ Cắt**.
- **Root Cause**:
  1. In `frontend/src/pages/ProductionDashboard.css`, `.prod-table .col-freeze` set `background: #ffffff` with higher specificity than `.prod-table th` (`background: #1e40af; color: #ffffff`), while `.prod-table th.col-freeze` omitted `background: #1e40af`.
  2. `/working` pointed to the obsolete Phase 4D-2A demo `WorkerFoundationPage.jsx` (a near-duplicate of `CutFormPage.jsx`), which did not exist in the legacy sidebar.
- **Fix**:
  - Added `background: #1e40af; color: #ffffff;` to `.prod-table th.col-freeze` in `ProductionDashboard.css`.
  - Removed the `Nhật Ký Làm Việc` link and `canSeeWorking` from `Sidebar.jsx`, redirected `/working` to `<HomeRedirect />` in `AppRoutes.jsx`, and updated `AGENTS.md` + `verify_full_parity.mjs`.
- **Prevention**:
  - Whenever a sticky/frozen column class overrides `background`, always add an explicit `th.col-freeze` rule preserving header contrast.
  - Remove links to temporary foundation/demo pages once real pages are complete.

---

## 16. Missing `__init__.py` Caused `manage.py test` to Skip `Accounting` and `Inventory` API Tests
- **Symptom**: Running `..\virtualenv\Scripts\python.exe manage.py test` discovered only `51` tests, whereas explicitly passing `Accounting.api.tests Inventory.api.tests Working.api.tests ProcessMonitoring.api.tests_auth` ran `67` API tests.
- **Root Cause**: `Accounting/api/` and `Inventory/api/` lacked `__init__.py` (PEP 420 namespace packages), so Django's default test discovery skipped `tests.py` inside those directories.
- **Fix**: Added empty `Accounting/api/__init__.py` and `Inventory/api/__init__.py`. `manage.py test` then automatically discovered all tests.
- **Prevention**: Every package containing `tests.py` or Django/DRF modules must include an `__init__.py` file.

---

## 17. Block Worker Roles from Editing/Deleting Their Own Submitted Reports (`BASIC`, `KCS`, `HOAN_THIEN`, `NHA_CAT`, `KHO`)
- **Symptom**: `BaseTrackingViewSet` used `IsOwnerOrAdmin` and `WorkerReportListPage.jsx` rendered `Sửa`/`Xóa` buttons for creators in `BASIC`, `KCS`, `HOAN_THIEN`, and `NHA_CAT`, letting workers edit/delete their own submitted records (whereas only `QUAN_LY` and `PREMIUM` are allowed to edit/delete submitted data).
- **Fix**:
  - Switched `BaseTrackingViewSet.modify_permission_class()` to `IsAdminOrManager` (`PREMIUM`, `QUAN_LY` only) and `DefectReturnReportViewSet`/`SampleTakeReportViewSet` to `DenyTicketMutation` (`403` for all roles on exception ticket edit/delete).
  - Hid the `Thao tác` column and `Sửa`/`Xóa` buttons in `WorkerReportListPage.jsx` for worker roles (`canEditDelete = hasAnyRole(['PREMIUM', 'QUAN_LY'])`).
  - Updated `Working/api/tests.py` and `verify_full_parity.mjs` to assert `403` on worker self `PATCH`/`DELETE` and `200`/`204` for `QUAN_LY`/`PREMIUM`.
- **Prevention**: Verify both object-level permissions and UI action columns against business rules — never assume record owners may edit/delete their own submissions unless explicitly allowed.
