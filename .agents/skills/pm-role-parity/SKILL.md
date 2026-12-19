---
name: pm-role-parity
description: >-
  Checklist for auditing and updating role-based access control across Django backend DRF
  permissions, React ProtectedRoute, Sidebar.jsx, HomeRedirect, and legacy Django views for
  all 8 ProcessMonitoring roles. Use whenever adding a route, menu item, API endpoint, or role.
---

# ProcessMonitoring 8-Role Parity Checklist

Keep all **4 layers** synchronized with `AGENTS.md` and legacy Django (`localhost:8000`):

1. **Backend DRF Permissions** (`Working/api/permissions.py`, `Accounting/api/permissions.py`, `Inventory/api/permissions.py`):
   - `IsAccountingTeam`: `['KE_TOAN', 'PREMIUM']` only (never `QUAN_LY`).
   - `IsPremiumAdmin`: `['PREMIUM']` only (`AppUserViewSet`).
   - `IsProductionDashboardViewer`: `['PREMIUM', 'QUAN_LY', 'KE_TOAN']` (dashboards + product/color/size config writes).
   - `IsFinishingTicketCreator`: `['HOAN_THIEN']` only (creating defect/sample tickets).
   - `IsFinishingWorker`: `['HOAN_THIEN', 'PREMIUM', 'QUAN_LY']` (view/receive exception tickets).
   - `InventoryAccessPolicy`: `GET`/`POST` for `['KHO', 'PREMIUM', 'QUAN_LY', 'KE_TOAN']`; `PUT`/`PATCH`/`DELETE` for `['PREMIUM', 'QUAN_LY']`.
   - Worker report ViewSets: scope `get_queryset()` by `nguoi_nhap=request.user` for worker roles; assign `nguoi_nhap=request.user` in `perform_create()`.

2. **React Route Guards** (`frontend/src/routes/AppRoutes.jsx`):
   - Wrap EVERY protected route with `<ProtectedRoute allowedRoles={[...]} />` matching its DRF permission class.
   - Update `HomeRedirect` if the default landing page changes (`PREMIUM`/`QUAN_LY` → `/dashboard`, `KE_TOAN` → `/accounting`, `KHO` → `/inventory`, workers → their form).

3. **React Navigation UI** (`frontend/src/components/layout/Sidebar.jsx`):
   - Show links only to permitted roles (note intentional UX rules matching `localhost:8000`):
     - `PREMIUM` does NOT see `Quy Trình Sản Xuất` data entry links or `Ghi Nhận Nhập Kho` (`/inventory/nhap`).
     - `KE_TOAN` does NOT see `Ghi Nhận Nhập Kho` (`/inventory/nhap`) or `Trả hàng lỗi & Lấy mẫu` (`/working/ngoai-le`).
     - `QUAN_LY` does NOT see `Kế Toán & Tài Chính` (`/accounting*`) or `Quản lý Tài khoản` (`/manage-accounts`).
   - Use `end` prop on parent index routes (e.g. `/accounting`, `/inventory`) and query-aware `isActive` for `/dashboard?tab=cut` vs `/dashboard?tab=tracking`.
   - Hide action buttons (Create, Edit, Delete) in pages when the active role lacks permission.

4. **Tests & Verification**:
   - Add positive (`200`/`201`) and negative (`403`/`404`) assertions in `*/api/tests.py`.
   - Update `expectedHrefs` / `allowedCheck` / `blockedCheck` in `.agents/skills/pm-browser-verify/scripts/verify_full_parity.mjs` and re-run it.
   - For adding a **brand-new role**, also check `django-add-new-role-checklist` for legacy Django template files (`register.html`, `manage_accounts.html`, `AppUser.ROLE_CHOICES`).
