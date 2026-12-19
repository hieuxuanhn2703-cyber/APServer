# Phase 4D-2F: Exception Forms Migration Report (Defect Return & Sample Take)

## 1. Executive Summary
Migrated the legacy Hoàn Thiện — Ngoại Lệ (Exception Forms: Trả Hàng Lỗi & Lấy Hàng Mẫu) from Django Templates to React at `/working/ngoai-le`, preserving Django as the authoritative backend for role-based creation/receive permissions, `nguoi_nhap` assignment, transactional row locking, and over-receive validation.

After implementation and live Chrome CDP verification, all 22/22 cumulative browser checks (`EXC-01` → `EXC-13`, responsive viewports, and cumulative Cut + Process + KCS + Finishing regression), 44/44 Django automated tests (`2.665s`), and `npm run build` (`1.16s`) passed with 0 unexpected console/network errors.

## 2. Legacy Exception Forms Audit
Audited:
- `Working/forms.py`:
  - `DefectReturnForm`: `ngay_tra` (`DateField`, `initial=datetime.date.today`), `xuong` (`IntegerField`, required, `min_value=1`), `to` (`IntegerField`, required, `min_value=1`), `ma_hang`, `mau` (`ChoiceField` with Product-Color `clean()` check), `so_luong_tra` (`IntegerField`, required, `min_value=1`).
  - `SampleTakeForm`: `ngay_lay` (`DateField`, `initial=datetime.date.today`), `ma_hang`, `mau` (`ChoiceField` with Product-Color `clean()` check), `nguoi_lay_choice` (`""`, `"Kỹ thuật"`, `"KCS"`, `"Lãnh đạo"`, `"Khác"`), `nguoi_lay_khac` (required when `nguoi_lay_choice == "Khác"`), `so_luong_lay` (`IntegerField`, required, `min_value=1`).
- `Working/views.py`:
  - `finishing_ngoai_le_view`: `@login_required`, allows `["HOAN_THIEN", "PREMIUM", "QUAN_LY"]`, enforces `user.role == "HOAN_THIEN"` on `POST` creation (`PermissionDenied` otherwise), supports `?tab=tab-tra-hang|tab-lay-mau` and `?show_all=1`, prefetches `receive_logs__nguoi_nhap`.
  - `defect_receive_back_view` & `sample_receive_back_view`: `@login_required`, allows `["HOAN_THIEN", "PREMIUM", "QUAN_LY"]`, records partial/full receive logs (`DefectReceiveLog`, `SampleReceiveLog`) and updates `so_luong_nhan_lai`.
- `Working/templates/hoan_thien_ngoai_le.html`: Two-tab segmented UI (`1. Trả Hàng Lỗi`, `2. Lấy Hàng Mẫu`), pending vs all filter, desktop table (`> 900px`) vs mobile cards (`<= 900px`), and `"Nhận Lại"` modal.
- `Working/api/views.py` & `Working/api/permissions.py`:
  - `DefectReturnReportViewSet` (`/api/v1/working/exceptions/defects/`) and `SampleTakeReportViewSet` (`/api/v1/working/exceptions/samples/`):
    - `create`: protected by `IsFinishingTicketCreator` (`request.user.role == 'HOAN_THIEN'` only).
    - `list` / `retrieve` / `receive`: protected by `IsFinishingWorker` (`request.user.role in ['HOAN_THIEN', 'PREMIUM', 'QUAN_LY']`).
    - Supports `?is_pending=true|false` and DRF pagination (`PAGE_SIZE = 20`).

## 3. Field Parity Matrix

### 3.1 Defect Return (`1. Trả Hàng Lỗi`)
| Field        | Legacy (`DefectReturnForm`) | Model (`DefectReturnReport`) | Serializer (`DefectReturnReportSerializer`) | React (`ExceptionFormsPage.jsx`)        |
| ------------ | --------------------------- | ---------------------------- | ------------------------------------------- | --------------------------------------- |
| Date         | `ngay_tra`                  | `DateField`                  | `ngay_tra`                                  | `<input type="date">` (default today)   |
| Product      | `ma_hang`                   | `CharField`                  | `ma_hang`                                   | `ProductColorCascade`                   |
| Color        | `mau`                       | `CharField`                  | `mau`                                       | `ProductColorCascade`                   |
| Workshop     | `xuong` (>=1)               | `PositiveIntegerField`       | `xuong` (`min_value=1`, required)           | `WorkerNumberInput` (required >= 1)     |
| Line/Team    | `to` (>=1)                  | `PositiveIntegerField`       | `to` (`min_value=1`, required)              | `WorkerNumberInput` (required >= 1)     |
| Return Qty   | `so_luong_tra` (>=1)        | `PositiveIntegerField`       | `so_luong_tra` (`min_value=1`, required)    | `WorkerNumberInput` (required >= 1)     |
| Receive Back | `ngay_nhan`, `so_luong_nhan_lai`, `ghi_chu` | `DefectReceiveLog` | `receive` action (`ngay_nhan`, `quantity`, `ghi_chu`) | `ReceiveExceptionModal.jsx` |

### 3.2 Sample Take (`2. Lấy Hàng Mẫu`)
| Field        | Legacy (`SampleTakeForm`)   | Model (`SampleTakeReport`)   | Serializer (`SampleTakeReportSerializer`)   | React (`ExceptionFormsPage.jsx`)        |
| ------------ | --------------------------- | ---------------------------- | ------------------------------------------- | --------------------------------------- |
| Date         | `ngay_lay`                  | `DateField`                  | `ngay_lay`                                  | `<input type="date">` (default today)   |
| Product      | `ma_hang`                   | `CharField`                  | `ma_hang`                                   | `ProductColorCascade`                   |
| Color        | `mau`                       | `CharField`                  | `mau`                                       | `ProductColorCascade`                   |
| Taker Choice | `nguoi_lay_choice`          | — (resolved to `nguoi_lay`)  | —                                           | `<select>` (`Kỹ thuật`, `KCS`, `Lãnh đạo`, `Khác`) |
| Custom Taker | `nguoi_lay_khac` (if `Khác`) | `nguoi_lay` (`CharField`)   | `nguoi_lay` (`required=True`)               | Conditional `<input type="text">`       |
| Sample Qty   | `so_luong_lay` (>=1)        | `PositiveIntegerField`       | `so_luong_lay` (`min_value=1`, required)    | `WorkerNumberInput` (required >= 1)     |
| Receive Back | `ngay_nhan`, `so_luong_nhan_lai`, `ghi_chu` | `SampleReceiveLog` | `receive` action (`ngay_nhan`, `quantity`, `ghi_chu`) | `ReceiveExceptionModal.jsx` |

## 4. Role Matrix & Backend Authority
| Role         | Route `/working/ngoai-le` | Creation Forms (Defect & Sample) | `POST` Create API (`IsFinishingTicketCreator`) | List & Receive Back (`IsFinishingWorker`) |
| ------------ | ------------------------- | -------------------------------- | ---------------------------------------------- | ----------------------------------------- |
| `HOAN_THIEN` | Allowed                   | Visible                          | `201 Created` (`nguoi_nhap` set by backend)    | Allowed (`200 OK`)                        |
| `QUAN_LY`    | Allowed                   | Hidden (read/receive notice shown) | `403 Forbidden`                              | Allowed (`200 OK`)                        |
| `PREMIUM`    | Allowed                   | Hidden (read/receive notice shown) | `403 Forbidden`                              | Allowed (`200 OK`)                        |
| `NHA_CAT` / `BASIC` / `KCS` | Blocked (`Không Có Quyền Truy Cập`) | N/A | `403 Forbidden` | `403 Forbidden` |

## 5. Double-Click Guards & Transactional Over-Receive Protection
- **Client-side double-submit guards**:
  - Ticket creation (`ExceptionFormsPage.jsx`) uses `useWorkerForm.js`, which guards `handleSubmit` with synchronous `isSubmittingRef.current` before React re-renders the disabled submit button.
  - Receive-back submission (`ReceiveExceptionModal.jsx`) guards `handleSubmit` with synchronous `isReceivingRef.current` alongside `isReceiving` state so rapid double-clicks on `"Lưu Lần Nhận Lại Này"` cannot dispatch 2 `POST .../receive/` requests.
- **Server-side transaction & over-receive integrity**:
  - `DefectReturnReportViewSet.receive` and `SampleTakeReportViewSet.receive` execute inside `with transaction.atomic():` using `select_for_update()` to serialize concurrent updates on the same ticket row, validate `quantity > 0` and `quantity <= so_luong_treo` (returning HTTP `400` if exceeded), increment `so_luong_nhan_lai`, and append a `DefectReceiveLog` / `SampleReceiveLog` row. (Client-side `isReceivingRef` prevents duplicate UI clicks; backend `select_for_update()` enforces serialized balance checks rather than request idempotency.)

## 6. React Components & Routing
- `frontend/src/pages/ExceptionFormsPage.jsx` & `frontend/src/pages/ExceptionForms.css`: Two-tab page (`?tab=defect|sample`), creator-only Defect & Sample forms, `Đang treo` (`is_pending: 'true'`) vs `Tất cả lịch sử` (`{}`) filter, DRF pagination (`PAGE_SIZE = 20`), desktop table (`> 900px`) and mobile card layout (`<= 900px`).
- `frontend/src/components/worker/ReceiveExceptionModal.jsx`: Modal with `ngay_nhan` (default today), `quantity` (default `so_luong_treo`), `ghi_chu`, `isReceivingRef` lock, and inline `400`/`403` error display.
- `frontend/src/pages/FinishingFormPage.jsx`: Added `<Link to="/working/ngoai-le" className="btn-entry-list">Trả Hàng / Lấy Mẫu</Link>`.
- `frontend/src/routes/AppRoutes.jsx`: Added `/working/ngoai-le` (`ProtectedRoute allowedRoles={['PREMIUM', 'QUAN_LY', 'HOAN_THIEN']}`).
- `frontend/src/components/layout/Sidebar.jsx`: Added `Trả Hàng / Lấy Mẫu` (`/working/ngoai-le`) under `Báo Cáo Tổng Hợp` for `PREMIUM` & `QUAN_LY`, and under `Quy Trình Sản Xuất` for `HOAN_THIEN` (`PREMIUM` still sees no data entry links).

## 7. Verification Evidence
- **Cumulative Browser Verification (`22/22 PASS`)**:
  - `EXC-01` → `EXC-13`: Role access & navigation (`HOAN_THIEN` from `/working/hoan-thien` & Sidebar; `QUAN_LY` & `PREMIUM` read/receive notice with hidden creation forms), tab switching & `?tab=` URL sync, Defect Return creation & persistence (omitting `nguoi_nhap`), Sample Take preset & `"Khác"` conditional input validation & creation, `Đang treo` vs `Tất cả lịch sử` filtering, partial and full `"Nhận Lại"` modal updates (`so_luong_nhan_lai`, `so_luong_treo`, `receive_logs`), over-receive validation (`400` handled cleanly), double-click prevention on both creation and modal receive, and `403`/route blocking for unauthorized roles (`NHA_CAT`, `BASIC`, `KCS`).
  - Responsive viewports: `390×844`, `768×1024`, `1440×900` — **PASS** (`scrollWidth <= innerWidth`, mobile cards below `900px`, desktop table above `900px`).
  - Cumulative regression across Cut (`/working/to-cat`), Process (`/working/san-xuat`), KCS (`/working/kcs`), and Finishing (`/working/hoan-thien`) — **PASS**.
  - Unexpected console/network errors: **0**.
- **Backend Automated Tests**: `44/44 PASS` (`2.665s`).
- **Frontend Production Build**: `npm run build` in `frontend/` — **PASS** (`1.16s`).

## 8. Final Verdict
**PASS**. Exception Forms migration (Phase 4D-2F) verified end-to-end with 22/22 cumulative browser checks, 44/44 Django tests, and clean production build.
