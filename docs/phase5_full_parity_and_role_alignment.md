# Phase 5 (Phases A–E): Full Feature Parity, 8-Role Alignment & End-to-End Verification

## 1. Executive Summary
Completed full feature parity between legacy Django Templates (`localhost:8000`) and the React frontend across all 8 roles (`PREMIUM`, `QUAN_LY`, `KE_TOAN`, `KHO`, `NHA_CAT`, `BASIC`, `KCS`, `HOAN_THIEN`), covering role/permission alignment, Change Password, Accounting sub-pages, Inventory sub-pages, Admin/Config pages, and Worker List/Edit/Delete views across **22 active feature routes** in `AppRoutes.jsx` (plus `/login`, `/`, and `*`).

All 5 sub-phases passed real Chrome CDP verification (`Phase A: 13/13`, `Phase B: 13/13`, `Phase C: 8/8`, `Phase D: 12/12`, `Phase E: 10/10`), `105/105` Django automated tests (`3.784s`), `makemigrations --check --dry-run` (`No changes detected`), `manage.py check`, and `npm run build` (`1.63s`) with `0` console/network/SVG errors.

---

## 2. Phase A — Role & Permission Parity + Change Password + Sidebar Alignment
- **Backend Permissions (`Accounting/api/permissions.py`, `Working/api/permissions.py`, `Working/api/views.py`, `Working/api/serializers.py`)**:
  - Restricted `IsAccountingTeam` to `['KE_TOAN', 'PREMIUM']` (removing `QUAN_LY` to match `Accounting/views.py` and `Working/templates/sidebar.html`).
  - Added `IsPremiumAdmin` (`role == 'PREMIUM'`) and restricted `AppUserViewSet` to `[IsPremiumAdmin()]` (blocking `QUAN_LY` with `403`). Updated `AppUserCreateSerializer` so `PATCH` updates `role` / `is_approved` / `name` without requiring `password` (while still requiring `password` on `POST`).
  - Updated `ProductViewSet`, `ProductColorViewSet`, and `ProductSizeViewSet` write permissions to `[IsProductionDashboardViewer()]` (`['PREMIUM', 'QUAN_LY', 'KE_TOAN']`), keeping `IsAppUser` for `list`/`retrieve`.
- **Change Password API & UI (`ProcessMonitoring/api/auth_views.py`, `ProcessMonitoring/api/urls.py`, `frontend/src/api/auth.js`, `frontend/src/pages/ChangePasswordPage.jsx`)**:
  - Added `ChangePasswordAPIView` at `POST /api/v1/auth/change-password/` replicating `Working/views.py::change_password_view` validation (`"Mật khẩu cũ không chính xác."`, `"Mật khẩu mới không khớp."`, `"Vui lòng nhập mật khẩu mới."`, and `200` `"Đổi mật khẩu thành công."`).
  - Built `/change-password` (`ChangePasswordPage.jsx`) with synchronous `isSubmittingRef` guard and accessible `Đổi MK` link in `Sidebar.jsx` footer for all roles.
- **8-Role Routing & Sidebar Parity (`AppRoutes.jsx`, `Sidebar.jsx`, `AccountingDashboardPage.jsx`)**:
  - `HomeRedirect`: `PREMIUM`/`QUAN_LY` → `/dashboard`, `KE_TOAN` → `/accounting`, `KHO` → `/inventory`, `NHA_CAT` → `/working/to-cat`, `BASIC` → `/working/san-xuat`, `KCS` → `/working/kcs`, `HOAN_THIEN` → `/working/hoan-thien`.
  - Wrapped `/accounting*` in `['PREMIUM', 'KE_TOAN']` and `/inventory*` in `['PREMIUM', 'QUAN_LY', 'KE_TOAN', 'KHO']`.
  - `Sidebar.jsx`: `Báo Cáo Tổng Hợp` splits `/dashboard?tab=cut` (`Tổng hợp dữ liệu`) and `/dashboard?tab=tracking` (`Theo dõi Đơn hàng`) using `useLocation()`, plus `Trả hàng lỗi & Lấy mẫu` (`/working/ngoai-le`) for `PREMIUM`/`QUAN_LY`; Vietnamese role badges in footer; `PREMIUM` keeps its 12-item sidebar without worker data entry links.
- **Verified**: `13/13` browser checks across all 8 roles — **PASS**.

---

## 3. Phase B — Accounting Sub-Pages Migration (`PREMIUM` & `KE_TOAN` only)
- **Backend (`Accounting/api/serializers.py`, `Accounting/api/views.py`)**:
  - Added `quantity` (`product_color.quantity`) to `ProductPriceSerializer`.
  - `ExportReportSerializer`: auto-looks up `ProductPrice.don_gia` when `don_gia` is omitted on `create()`, always computes `thanh_tien = so_luong_xuat * don_gia` on `create()`, and explicitly recalculates `thanh_tien` on `update()` (`PATCH`/`PUT`), overcoming `ExportReport.save()`'s `if not self.thanh_tien` guard.
  - `ProductPriceViewSet.list()`: ensures any `ProductColor` missing a `ProductPrice` row receives one via `ProductPrice.objects.get_or_create(product_color=pc)`.
- **React Pages (`frontend/src/api/accounting.js`, `AccountingSubPages.css`)**:
  - `AccountingExportPage.jsx` (`/accounting/xuat-hang`): Create form with live unit price & `Thành tiền` preview, searchable/paginated history, edit modal, and delete confirmation modal.
  - `AccountingPricePage.jsx` (`/accounting/don-gia`): Searchable price table & mobile cards with per-row `Lưu` and bulk `"Lưu Tất Cả Thay Đổi"`.
  - `AccountingTeamRevenuePage.jsx` (`/accounting/bao-cao-to-xuong`): Quick presets (`Tháng này`, `Tháng trước`, `Toàn bộ` passing explicit `?tu_ngay=` for all-time), date/workshop/team/product filters, 4 KPI cards, and 3 tabs (`Chi tiết theo Ngày & Tổ`, `Tổng hợp theo Tổ / Xưởng`, `Tổng hợp theo Ngày`).
- **Verified**: `13/13` cumulative browser checks — **PASS**.

---

## 4. Phase C — Inventory Sub-Pages Migration (`PREMIUM`, `QUAN_LY`, `KE_TOAN`, `KHO`)
- **Backend (`Inventory/api/views.py`, `Inventory/api/serializers.py`)**:
  - Added `DjangoFilterBackend` (`ma_hang`, `mau`, `don_vi`), `SearchFilter`, `OrderingFilter`, and `start_date`/`end_date` filtering on `ngay_nhap` (`MaterialReceiptViewSet`) and `ngay_xuat` (`MaterialIssueViewSet`).
  - Updated `MaterialReceiptSerializer.validate()` and `MaterialIssueSerializer.validate()` to fall back to `self.instance.don_vi` / `self.instance.so_luong` on `PATCH` and enforce `so_luong > 0` and integer values when `don_vi == 'chiếc'`.
- **React Pages (`frontend/src/api/inventory.js`, `InventoryFilterBar.jsx`, `InventorySubPages.css`)**:
  - `InventoryReceiptCreatePage.jsx` (`/inventory/nhap`): Material receipt entry form (Sidebar link shown only to `KHO` and `QUAN_LY`).
  - `InventoryReceiptHistoryPage.jsx` (`/inventory/lich-su-nhap`) & `InventoryIssueHistoryPage.jsx` (`/inventory/lich-su-xuat`): Filtered/paginated history with `Sửa` (`PATCH`) & `Xóa` (`DELETE`) modals shown ONLY to `PREMIUM` and `QUAN_LY` (hidden for `KHO` and `KE_TOAN`).
  - Updated `InventoryFilterBar.jsx` quick action links from legacy `/kho/*` to React Router `<Link>` routes (`/inventory/nhap`, `/inventory/lich-su-nhap`, `/inventory/lich-su-xuat`).
- **Verified**: `8/8` cumulative browser checks — **PASS**.

---

## 5. Phase D — Admin & System Pages Migration (`/config` & `/manage-accounts`)
- **Backend (`Working/api/views.py`)**:
  - `AppUserViewSet.get_queryset()`: excludes `self.request.user.id` and orders by `-id`.
  - `AppUserViewSet.destroy()`: catches `django.db.models.ProtectedError` and returns HTTP `400` (`"Không thể xóa tài khoản đã có dữ liệu phát sinh. Vui lòng dùng chức năng Khóa tài khoản."`).
- **React Pages (`frontend/src/api/working.js`, `AdminPages.css`)**:
  - `ConfigManagementPage.jsx` (`/config`, allowed roles: `['PREMIUM', 'QUAN_LY', 'KE_TOAN']`): Searchable product cards, `"Thêm Mã Hàng Mới"` modal (with optional initial colors), per-product `"+ Thêm Màu"` & `"Xóa Mã Hàng"`, and per-color `"Sửa"` & `"Xóa"`.
  - `AccountManagementPage.jsx` (`/manage-accounts`, allowed role: `['PREMIUM']` ONLY): Search & role filter, `"+ Tạo Tài Khoản Mới"` modal, 8-role selector + `"Lưu"`, `"Khóa TK"` / `"Phê duyệt"` toggle, and `"Xóa"` confirmation modal with graceful `ProtectedError` `400` handling.
- **Verified**: `12/12` cumulative browser checks — **PASS**.

---

## 6. Phase E — Worker List / Edit / Delete Parity & `ProductColorCascade` Fix
- **Reusable List/Edit/Delete (`frontend/src/pages/WorkerReportListPage.jsx`, `WorkerReportListPage.css`, `FormSuccessCard.jsx`)**:
  - Created a single data-driven `WorkerReportListPage` supporting `reportType = 'cut' | 'process' | 'kcs' | 'finishing'` at `/working/to-cat/danh-sach`, `/working/san-xuat/danh-sach`, `/working/kcs/danh-sach`, and `/working/hoan-thien/danh-sach`.
  - Supports date/product/color filters, DRF `PAGE_SIZE = 20` pagination, cumulative totals, desktop table (`> 900px`) + mobile cards (`<= 900px`), `Sửa` modal (`PATCH` with `?next=` context return support and synchronous `isSavingRef`), and `Xóa` modal (`DELETE` with `isDeletingRef`).
  - Wired `"Xem Danh Sách Đã Nhập"` buttons in `CutFormPage`, `ProcessFormPage`, `KcsFormPage`, `FinishingFormPage`, and `FormSuccessCard`.
- **`ProductColorCascade.jsx` Fix**:
  - Fixed initial-mount `loading` race condition in `frontend/src/components/worker/ProductColorCascade.jsx` where `useEffect` wiped pre-populated `selectedColor` while `useCascadeConfig()` was still fetching (`loading === true`). Added `if (loading || error || Object.keys(cascade).length === 0) return;` guard while preserving Edge Case B stale-color clearing after load.
- **Verified (`10/10` Browser Suites — PASS)**:
  - `WLIST-01..05` (Cut, Process, KCS, Finishing list/filter/edit/delete + unauthorized `403` isolation) — **PASS**.
  - `WLIST-RESP` (`390×844`, `768×1024`, `1440×900`) — **PASS**.
  - `FULL-8-ROLE` (all 8 roles login, home redirect, sidebar parity, protected route access) — **PASS**.
  - `FULL-MODULES` (**22/22** React routes rendered without errors) — **PASS**.
  - `LEGACY-SMOKE` (legacy Django routes sanity check) — **PASS**.
  - `FINAL-CONSOLE-NET` (`0` unexpected console, network, or SVG errors) — **PASS**.

---

## 7. Automated Test, Schema & Build Summary
- `..\virtualenv\Scripts\python.exe manage.py test`: **105/105 PASS** (`3.784s`) (plus `Accounting.api.tests` `10/10 PASS` & `Inventory.api.tests` `15/15 PASS`).
- `..\virtualenv\Scripts\python.exe manage.py makemigrations --check --dry-run`: **PASS** (`No changes detected`).
- `..\virtualenv\Scripts\python.exe manage.py check`: **PASS** (`System check identified no issues (0 silenced).`).
- `npm run build` (in `frontend/`): **PASS** (`103 modules transformed`, built in `1.63s`).

## 8. Final Verdict
**PASS**. Full Django-to-React parity across all 8 roles and all 22 feature routes (Phases A–E) is verified and complete. Legacy Django templates remain intact for parallel fallback and legacy-only utilities (Excel export downloads and public `/register/`).
