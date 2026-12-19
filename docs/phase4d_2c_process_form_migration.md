# Phase 4D-2C: Process Form Migration Report

## 1. Executive Summary
Migrated the legacy Quy Trình Sản Xuất (Process / Sewing Form) from Django Templates to React at `/working/san-xuat`, reusing the Phase 4D-2A/2B worker form components while preserving Django as the authoritative backend for validation, role permissions, and `nguoi_nhap` assignment.

During live browser verification setup, an environment-level test-user authentication blocker was resolved (4 test-only accounts in MySQL `process_monitoring` were updated from 32-char MD5 digests to match `Working/auth_utils.py::verify_credentials`, without modifying `Working/auth_utils.py` or any real user accounts).

After implementation and verification, all 22/22 cumulative browser checks (`PROC-01` → `PROC-12`, responsive viewports, and Cut regression), 44/44 Django automated tests, and `npm run build` passed.

## 2. Legacy Process Form Audit
Audited:
- `Working/views.py::web_view` (`@login_required`, restricted to `['BASIC', 'PREMIUM', 'QUAN_LY']` via `PermissionDenied`, assigns `size="N/A"` and `nguoi_nhap=current_user`, renders `Working/templates/web.html` with `config = load_config()`).
- `Working/forms.py::ProcessForm`:
  - `ngay_lam_viec` (`DateField`, required, `initial=datetime.date.today`)
  - `xuong` (`IntegerField`, required, `min_value=1`, `initial=0`, error messages for `min_value` / `required`)
  - `to` (`IntegerField`, required, `min_value=1`, `initial=0`, error messages for `min_value` / `required`)
  - `so_luong_ld` (`IntegerField`, optional, `min_value=0`, `initial=0`)
  - `ma_hang`, `mau` (`ChoiceField` with `clean()` checking `ma_hang` in `config` and `mau` in `config[ma_hang]["colors"]`)
  - `co` (`CharField`, optional, `initial="N/A"`)
  - 7 stage counts (`IntegerField`, optional, `min_value=0`, `initial=0`): `nhan_btp`, `vao_chuyen`, `giua_chuyen`, `ra_chuyen`, `thu_hoa`, `la_thanh_pham`, `nhap_hoan_thien`.
- `Working/templates/web.html`: 3 form sections (`1. Thông tin ca làm việc` in `entry-grid grid-cols-4`, `2. Mã hàng & Màu sắc` in `entry-grid grid-cols-2` with hidden `#id_co` = `"N/A"`, `3. Sản lượng các công đoạn` in `entry-grid grid-cols-4` with `nhap_hoan_thien` spanning 2 columns).
- `Working/urls.py`: legacy route `path("", views.web_view, name="web")` preserved at `/`.

## 3. Field Parity Matrix
| Field           | Legacy template     | Django form   | Model (`ProcessReport`) | API serializer (`ProcessReportSerializer`) | React (`ProcessFormPage.jsx`)        |
| --------------- | ------------------- | ------------- | ----------------------- | ------------------------------------------ | ------------------------------------ |
| Date            | `ngay_lam_viec`     | `DateField`   | `DateField`             | `ngay_lam_viec`                            | `<input type="date">` (default today) |
| Workshop        | `xuong`             | `IntegerField` (>=1) | `PositiveIntegerField` | `xuong` (`min_value=1`, required)     | `WorkerNumberInput` (required >= 1)  |
| Line/Team       | `to`                | `IntegerField` (>=1) | `PositiveIntegerField` | `to` (`min_value=1`, required)        | `WorkerNumberInput` (required >= 1)  |
| Labor count     | `so_luong_ld`       | `IntegerField` (>=0) | `PositiveIntegerField` | `so_luong_ld` (optional >= 0)         | `WorkerNumberInput` (default 0)      |
| Product         | `ma_hang`           | `ChoiceField` | `CharField(255)`        | `ma_hang`                                  | `ProductColorCascade`                |
| Color           | `mau`               | `ChoiceField` | `CharField(255)`        | `mau`                                      | `ProductColorCascade`                |
| Size            | `co` (hidden `"N/A"`) | `CharField` | `CharField(50, null=False)` | `size` (required)                     | Fixed `"N/A"` in state & payload     |
| Nhận BTP        | `nhan_btp`          | `IntegerField` | `PositiveIntegerField` | `nhan_btp` (default 0)                     | `WorkerNumberInput`                  |
| Vào Chuyền      | `vao_chuyen`        | `IntegerField` | `PositiveIntegerField` | `vao_chuyen` (default 0)                   | `WorkerNumberInput`                  |
| Giữa Chuyền     | `giua_chuyen`       | `IntegerField` | `PositiveIntegerField` | `giua_chuyen` (default 0)                  | `WorkerNumberInput`                  |
| Ra Chuyền       | `ra_chuyen`         | `IntegerField` | `PositiveIntegerField` | `ra_chuyen` (default 0)                    | `WorkerNumberInput`                  |
| Thu Hoá         | `thu_hoa`           | `IntegerField` | `PositiveIntegerField` | `thu_hoa` (default 0)                      | `WorkerNumberInput`                  |
| Là Thành Phẩm   | `la_thanh_pham`     | `IntegerField` | `PositiveIntegerField` | `la_thanh_pham` (default 0)                | `WorkerNumberInput`                  |
| Nhập Hoàn Thiện | `nhap_hoan_thien`   | `IntegerField` | `PositiveIntegerField` | `nhap_hoan_thien` (default 0)              | `WorkerNumberInput` (`span 2`)       |

## 4. `size="N/A"` & Backend Authority Requirement
- `Working/models.py::ProcessReport.size` is `models.CharField("Cỡ", max_length=50, null=False)` with no model-level default, and `ProcessReportSerializer` exposes `'size'` in `Meta.fields`.
- Legacy `Working/views.py::web_view` explicitly assigns `size="N/A"`, and `Working/templates/web.html` renders a hidden `<select id="id_co">` pre-selected to `"N/A"`.
- Accordingly, `ProcessFormPage.jsx` initializes `size: 'N/A'` and sends `size: values.size || 'N/A'` in the `POST /api/v1/working/reports/process/` payload without rendering a user-editable Size input.
- `nguoi_nhap` is in `ProcessReportSerializer.Meta.read_only_fields` and is never sent from React; Django assigns it from `request.user` in `BaseTrackingViewSet.perform_create`.

## 5. React Components & Routing
- `frontend/src/pages/ProcessFormPage.jsx`: Reuses `WorkerFormShell`, `WorkerFormField`, `WorkerNumberInput`, `ProductColorCascade`, `FormErrorSummary`, `FormSubmitButton`, `FormSuccessCard`, `useWorkerForm`, and `createProcessReport`.
- `frontend/src/routes/AppRoutes.jsx`:
  - Added `/working/san-xuat` protected by `allowedRoles={['PREMIUM', 'QUAN_LY', 'BASIC']}`.
  - Updated `HomeRedirect` so `BASIC` lands on `/working/san-xuat`.
- `frontend/src/components/layout/Sidebar.jsx`:
  - Added `canSeeProcess = hasAnyRole(['QUAN_LY', 'BASIC'])` linking `Báo Cáo Sản Xuất` to `/working/san-xuat` (hidden from `PREMIUM` per `.agents/rules/frontend.md`).

## 6. Verification Evidence
- **Cumulative Browser Verification (`verify_phase4d_2c.mjs` — 22/22 PASS)**:
  - `PROC-01` → `PROC-12`: Role access (`BASIC` / `QUAN_LY` / `PREMIUM`), required field rendering, Product → Color cascade & stale color clearing, numeric input focus/blur & negative stripping, local YYYY-MM-DD date input, `xuong >= 1` and `to >= 1` client validation, successful submission & DB persistence, `size: "N/A"` and omission of `nguoi_nhap` in POST payload, double-click duplicate prevention, server-side 400 error display, and unauthorized role blocking (`NHA_CAT` / `KCS`).
  - Responsive layout checks across mobile, tablet, and desktop viewports (`scrollWidth <= innerWidth` without overlap).
  - Cumulative regression check on Tổ Cắt (`/working/to-cat`).
- **Backend Automated Tests**: `44/44 PASS` (`Working.api.tests` & `Working.tests`).
- **Frontend Production Build**: `npm run build` in `frontend/` — **PASS**.

## 7. Final Verdict
**PASS**. Process Form migration (Phase 4D-2C) verified end-to-end with 22/22 cumulative browser checks, 44/44 Django tests, and clean production build.
