# API Documentation

**Status**: IMPLEMENTED (`DRF 3.18.0`, JWT Auth, `/api/v1/` namespace across `ProcessMonitoring/api/`, `Working/api/`, `Accounting/api/`, `Inventory/api/`).

- **Framework**: Django REST Framework (DRF) v3.18.0.
- **Format**: JSON.
- **URL Prefix**: `/api/v1/`
- **Authentication**: Custom JWT Authentication (`AppUserJWTAuthentication`, 15m access / 7d refresh) + `POST /api/v1/auth/change-password/`.
- **Pagination**: `PageNumberPagination` (`PAGE_SIZE = 20`; no `page_size_query_param`).
- **Role Matrix**: See `AGENTS.md` Section 3 (authoritative) and `.agents/rules/api.md`.
- **Key Endpoints**:
  - Auth: `/api/v1/auth/token/`, `/api/v1/auth/token/refresh/`, `/api/v1/auth/me/`, `/api/v1/auth/change-password/`
  - Working: `/api/v1/working/config/cascade/`, `products/`, `colors/`, `sizes/`, `users/`, `reports/{cut,process,kcs,finishing}/`, `exceptions/{defects,samples}/`, `dashboards/*`
  - Accounting: `/api/v1/accounting/{dashboard,prices,exports,payments,team-revenue}/` (all restricted to `KE_TOAN` and `PREMIUM`)
  - Inventory: `/api/v1/inventory/{summary,receipts,issues}/` (`GET`: `KHO`, `QUAN_LY`, `PREMIUM`, `KE_TOAN`; `POST`: `KHO`, `QUAN_LY`; `PUT`/`PATCH`: `PREMIUM`, `QUAN_LY`, `KE_TOAN`; `DELETE`: `PREMIUM`, `QUAN_LY`)

### 1. Authentication (`/api/v1/auth/`)
**Status:** IMPLEMENTED

Endpoints for JWT token generation and validation. Integrates seamlessly with the legacy `AppUser` model using a Custom DRF Authentication Class.

- **`POST /api/v1/auth/token/`**
  - **Purpose:** Obtain JWT access and refresh tokens.
  - **Request Body:** `{"account": "...", "password": "..."}`
  - **Response:** `{"access": "...", "refresh": "..."}`
  - **Permissions:** AllowAny
  - **Note:** Internally uses `verify_credentials` to ensure 100% compatibility with legacy passwords.

- **`POST /api/v1/auth/token/refresh/`**
  - **Purpose:** Refresh an expired access token using a valid refresh token.
  - **Request Body:** `{"refresh": "..."}`
  - **Response:** `{"access": "..."}`

- **`GET /api/v1/auth/me/`**
  - **Purpose:** Get details of the currently authenticated API user.
  - **Response:** `{"id": 1, "account": "...", "name": "...", "role": "..."}`
  - **Permissions:** IsAuthenticated

### Endpoints
- **Health (IMPLEMENTED)**: `GET /api/v1/health/` -> `{"status": "ok"}`
- **Auth (IMPLEMENTED)**: `POST /api/v1/auth/token/`, `POST /api/v1/auth/token/refresh/`, `GET /api/v1/auth/me/`
- **Inventory (PLANNED)**: `GET /api/v1/inventory/summary/`, `CRUD /api/v1/inventory/receipts/`, `CRUD /api/v1/inventory/issues/`
- **Accounting (PLANNED)**: `GET /api/v1/accounting/dashboard/`, `CRUD /api/v1/accounting/payments/`, `CRUD /api/v1/accounting/prices/`
- **Working (PLANNED)**: `CRUD /api/v1/working/users/`, `CRUD /api/v1/working/process-reports/`

### Response Conventions (PLANNED)
- **Success (200/201)**: `{ "data": ... }` or `{ "count": 100, "results": [...] }`
- **Validation Errors (400)**: `{ "errors": { "field": ["error message"] } }`
- **Permission Errors (403)**: `{ "error": "Chỉ quản lý mới có quyền chỉnh sửa phiếu nhập kho." }`

### Business Logic Boundaries
- **Keep in Django (API)**: JWT token generation, complex aggregations (`_calculate_cumulative_totals_prod`, `get_inventory_summary_data`), Excel exporting via openpyxl, Role-based view guards.
- **Move to React**: UI interaction logic (`cascade_select.js`, `excel_filter.js`), pre-submit form validation, and pagination UI state.
