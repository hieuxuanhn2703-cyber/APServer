# API Development Instructions

**Status**: IMPLEMENTED (`/api/v1/`)

## Stack

- **Framework**: Django REST Framework (DRF 3.18.0) under `/api/v1/`.
- **Authentication**: Custom JWT authentication (`ProcessMonitoring.api.authentication.AppUserJWTAuthentication`) integrated with `Working.models.AppUser`. Access token: 15 min; refresh token: 7 days.
- **Pagination**: `PageNumberPagination` with `PAGE_SIZE = 20`.
- **Filtering**: `django-filter` (`DjangoFilterBackend`), `SearchFilter`, `OrderingFilter`.

## Active API Modules

- `/api/v1/health/` — Health check
- `/api/v1/auth/token/`, `/api/v1/auth/token/refresh/`, `/api/v1/auth/me/`, `/api/v1/auth/change-password/`
- `/api/v1/working/` — `users/`, `config/{products,colors,sizes,cascade}/`, `reports/{cut,process,kcs,finishing}/`, `exceptions/{defects,samples}/` (+ `receive/`), `dashboards/{tracking,cut,process,kcs,finishing}/`
- `/api/v1/accounting/` — `prices/`, `exports/`, `payments/`, `dashboard/`, `team-revenue/`
- `/api/v1/inventory/` — `summary/`, `receipts/`, `issues/`

## Rules

- Enforce backend authorization strictly (frontend role checks are UX only):
  - `IsAccountingTeam`: `['KE_TOAN', 'PREMIUM']` only (never `QUAN_LY`).
  - `IsPremiumAdmin`: `['PREMIUM']` only for `AppUserViewSet`.
  - `IsProductionDashboardViewer`: `['PREMIUM', 'QUAN_LY', 'KE_TOAN']` (dashboards + product/color/size config writes).
  - `IsFinishingTicketCreator`: `['HOAN_THIEN']` only for creating defect/sample tickets.
  - `IsFinishingWorker`: `['HOAN_THIEN', 'PREMIUM', 'QUAN_LY']` for viewing/receiving exception tickets.
  - `InventoryAccessPolicy`: `GET`/`POST` for `['KHO', 'PREMIUM', 'QUAN_LY', 'KE_TOAN']`; `PUT`/`PATCH`/`DELETE` for `['PREMIUM', 'QUAN_LY']`.
- Never trust client-supplied `nguoi_nhap` / `nguoi_xuat`; always assign from `request.user`.
- Always use `select_related()` / `prefetch_related()` to prevent N+1 queries.
- Use `transaction.atomic()` + `select_for_update()` for balance-sensitive updates (e.g. exception `receive`).
- Return clean Vietnamese validation messages (`400`) instead of `500` (e.g. catch `ProtectedError` on `destroy()`).
- Verify any permission/serializer change against `Working/api/tests.py`, `Accounting/api/tests.py`, `Inventory/api/tests.py`, and `ProcessMonitoring/api/tests_auth.py`.
