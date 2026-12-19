# Phase 4D-2D: KCS Form Migration Report

## 1. Executive Summary
Migrated the legacy Quy Trình KCS (Quality Control Form) from Django Templates to React at `/working/kcs`, reusing the Phase 4D-2A worker form components while preserving Django as the authoritative backend for validation, role permissions, and `nguoi_nhap` assignment.

In addition, resolved the cross-user logout redirect UX observation in `frontend/src/components/layout/Sidebar.jsx` by calling `navigate('/login', { replace: true, state: null })` in `handleLogout` so switching accounts on the same tab clears any prior `location.state.from` route.

After implementation, all 20/20 cumulative browser checks (`KCS-01` → `KCS-12`, Logout UX fix, Process + Cut regression, and 3 responsive viewports), 44/44 Django automated tests, and `npm run build` passed.

## 2. Legacy KCS Form Audit
Audited:
- `Working/views.py::kcs_web_view` (`@login_required`, restricted to `["KCS", "PREMIUM", "QUAN_LY"]` via `PermissionDenied`, saves `KcsReport` with `size="N/A"` and `nguoi_nhap=current_user`, renders `Working/templates/kcs_web.html` with `config = load_config()`).
- `Working/forms.py::KcsForm`:
  - `ngay_lam_viec` (`DateField`, `initial=datetime.date.today`)
  - `xuong` (`IntegerField`, required, `min_value=1`, `initial=0`, error messages for `min_value` / `required`)
  - `to` (`IntegerField`, required, `min_value=1`, `initial=0`, error messages for `min_value` / `required`)
  - `ma_hang`, `mau` (`ChoiceField` with `clean()` checking `ma_hang` in `config` and `mau` in `config[ma_hang]["colors"]`)
  - 4 quality count fields (`IntegerField`, optional, `min_value=0`, `initial=0`): `qua_tay`, `dat`, `loi`, `tong_dat`.
- `Working/templates/kcs_web.html`: 3 form sections (`1. Thông tin ca làm việc & Đơn vị` in `entry-grid grid-cols-3`, `2. Mã hàng & Màu sắc` in `entry-grid grid-cols-2` with hidden `#id_co` = `"N/A"`, `3. Số lượng kiểm tra chất lượng` in `entry-grid grid-cols-4`).
- `Working/urls.py`: legacy route `path("kcs/", views.kcs_web_view, name="kcs_web")` preserved at `/kcs/`.

## 3. Field Parity Matrix
| Field     | Legacy template     | Django form             | Model (`KcsReport`)      | API serializer (`KcsReportSerializer`) | React (`KcsFormPage.jsx`)             |
| --------- | ------------------- | ----------------------- | ------------------------ | -------------------------------------- | ------------------------------------- |
| Date      | `ngay_lam_viec`     | `DateField`             | `DateField`              | `ngay_lam_viec`                        | `<input type="date">` (default today) |
| Workshop  | `xuong`             | `IntegerField` (>=1)    | `PositiveIntegerField`   | `xuong` (`min_value=1`, required)      | `WorkerNumberInput` (required >= 1)   |
| Line/Team | `to`                | `IntegerField` (>=1)    | `PositiveIntegerField`   | `to` (`min_value=1`, required)         | `WorkerNumberInput` (required >= 1)   |
| Product   | `ma_hang`           | `ChoiceField`           | `CharField(255)`         | `ma_hang`                              | `ProductColorCascade`                 |
| Color     | `mau`               | `ChoiceField`           | `CharField(255)`         | `mau`                                  | `ProductColorCascade`                 |
| Size      | `co` (hidden `"N/A"`) | —                     | `CharField(50, default="N/A")` | `size`                           | Fixed `"N/A"` in state & payload      |
| Qua Tay   | `qua_tay`           | `IntegerField` (>=0)    | `PositiveIntegerField`   | `qua_tay` (default 0)                  | `WorkerNumberInput`                   |
| Đạt       | `dat`               | `IntegerField` (>=0)    | `PositiveIntegerField`   | `dat` (default 0)                      | `WorkerNumberInput`                   |
| Lỗi       | `loi`               | `IntegerField` (>=0)    | `PositiveIntegerField`   | `loi` (default 0)                      | `WorkerNumberInput`                   |
| Tổng Đạt  | `tong_dat`          | `IntegerField` (>=0)    | `PositiveIntegerField`   | `tong_dat` (default 0)                 | `WorkerNumberInput`                   |

## 4. React Components, Routing & Logout UX Fix
- `frontend/src/pages/KcsFormPage.jsx`: Reuses `WorkerFormShell`, `WorkerFormField`, `WorkerNumberInput`, `ProductColorCascade`, `FormErrorSummary`, `FormSubmitButton`, `FormSuccessCard`, `useWorkerForm`, and `createKcsReport` (`POST /api/v1/working/reports/kcs/`). Sends `size: 'N/A'` and omits `nguoi_nhap`.
- `frontend/src/routes/AppRoutes.jsx`:
  - Added `/working/kcs` protected by `allowedRoles={['PREMIUM', 'QUAN_LY', 'KCS']}`.
  - Updated `HomeRedirect` so `KCS` redirects to `/working/kcs`.
- `frontend/src/components/layout/Sidebar.jsx`:
  - Added `canSeeKcs = hasAnyRole(['QUAN_LY', 'KCS'])` exposing `Báo Cáo KCS` -> `/working/kcs` (hidden from `PREMIUM` per `.agents/rules/frontend.md`).
  - Updated `canSeeWorking` to `hasAnyRole(['QUAN_LY', 'HOAN_THIEN'])`.
  - Updated `handleLogout` to call `navigate('/login', { replace: true, state: null })` after `logout()`, preventing User B from being redirected into User A's restricted `location.state.from` route after switching accounts on the same tab.

## 5. Verification Evidence
- **Cumulative Browser Verification (`20/20 PASS`)**:
  - `KCS-01` → `KCS-12`: Role access (`KCS`, `QUAN_LY`, `PREMIUM`), required field rendering, Product → Color cascade & stale color clearing, numeric input behavior (`0` → focus `""` → blur `0`, negative stripping), local `YYYY-MM-DD` date input, `xuong >= 1` / `to >= 1` client validation, successful submission & DB persistence, `size: "N/A"` and omission of `nguoi_nhap` in POST payload, double-click duplicate prevention, server-side `400` error display, and unauthorized role blocking.
  - Logout UX fix verified across user switches on the same tab.
  - Cumulative regression on Process (`/working/san-xuat`) and Cut (`/working/to-cat`).
  - Responsive verification across 3 viewports (mobile, tablet, desktop) with `scrollWidth <= innerWidth`.
- **Backend Automated Tests**: `44/44 PASS` (`Working.api.tests` & `Working.tests`).
- **Frontend Production Build**: `npm run build` in `frontend/` — **PASS** (`85 modules transformed`, built in `896ms`).

## 6. Final Verdict
**PASS**. KCS Form migration (Phase 4D-2D) and Logout UX fix verified end-to-end with 20/20 cumulative browser checks, 44/44 Django tests, and clean production build.
