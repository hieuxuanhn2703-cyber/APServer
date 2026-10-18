# Phase 4D-1 Report: Worker REST API Hardening & Foundation

**Status**: COMPLETED & VERIFIED  
**Final Verdict**: **PASS**  
**Date**: 2026-09-06  
**Scope**: Backend API Hardening only (`Working/api/`). Zero database migrations, zero model modifications, zero React worker pages, zero legacy views/templates decommissioned.

---

## 1. Executive Summary

Phase 4D-1 hardens the existing Django REST Framework (DRF) backend in `Working/api/` to establish a secure, trustworthy, and behaviorally compatible API foundation for future worker data entry (Phase 4D-2). Prior to this phase, the Worker REST APIs lacked several crucial constraints present in legacy Django views and forms:
1. Production report permissions were overly broad, allowing roles like `KE_TOAN` or cross-department workers to submit reports.
2. List and detail querysets did not isolate records to their respective owners, potentially leaking data between workers.
3. Product-color relationships were not validated at the serializer level, creating a risk that invalid combinations could be written.
4. Exception tickets (Defect Return and Sample Taking) lacked strict legacy role boundaries, row-level locking, and transactional protection against over-receiving.
5. React clients lacked a unified cascade configuration endpoint (`GET /api/v1/working/config/cascade/`) to populate dynamic product-color selections without redundant network round trips.

All of these vulnerabilities and gaps have been resolved. The REST API now strictly mirrors legacy Django behavior while maintaining full compatibility with the existing Production, Accounting, and Inventory dashboards.

---

## 2. Actual Code Findings

A thorough audit of the actual codebase revealed key architectural realities:
* **Custom User Model**: The project uses a custom `AppUser` model (in `Working/models.py`) with fields `name`, `account`, `password`, `role`, and `is_approved`. It does not inherit from `django.contrib.auth.models.AbstractBaseUser` and lacks standard fields like `last_login` or `is_staff`.
* **Legacy Authentication**: Legacy views in `Working/views.py` authenticate via custom session management (`request.session['user_id'] = user.id` in `Working/auth_utils.py`), whereas REST APIs use JWT via `rest_framework_simplejwt`.
* **Exception Ticket Creation Privilege**: In `Working/views.py` (legacy `finishing_ngoai_le_view`), only `HOAN_THIEN` workers are permitted to open new defect return or sample tickets. `PREMIUM` and `QUAN_LY` can inspect and receive items, but cannot create tickets.
* **Worker Department Isolation**: In legacy forms (`CutForm`, `ProcessForm`, `KcsForm`, `FinishingForm`), fields like `ma_hang` and `mau` are validated against `Product` and `ProductColor`. In `ProcessReport`, the `size` field has no model default (`null=False`), making it mandatory, while other models provide `default="N/A"`.
* **Shared Activity Visibility for Dashboards**: `ProductionDashboardPage.jsx` and legacy managers/accountants need to query activity logs across all workers (`/api/v1/working/reports/cut/`, etc.). Therefore, list querysets must separate worker data-entry isolation from management/accounting dashboard visibility.

---

## 3. Changes Implemented

The following backend hardening measures were implemented in `Working/api/`:
1. **`Working/api/permissions.py`**:
   - Refined `IsBasicWorker`, `IsCutWorker`, `IsKcsWorker`, and `IsFinishingWorker` to grant write permissions strictly to the responsible worker role plus `PREMIUM` and `QUAN_LY`.
   - Introduced `IsFinishingTicketCreator` to restrict exception ticket creation strictly to `HOAN_THIEN` (blocking `PREMIUM` and `QUAN_LY`).
   - Introduced view permissions `IsCutViewAllowed`, `IsProcessViewAllowed`, `IsKcsViewAllowed`, `IsFinishingViewAllowed` allowing respective worker roles, management (`PREMIUM`, `QUAN_LY`), and read-only accounting (`KE_TOAN`).
   - Retained `IsOwnerOrAdmin` for object-level update/delete.
2. **`Working/api/serializers.py`**:
   - Created `ProductColorValidationMixin` enforcing that `ma_hang` exists in `Product` and `mau` exists in `ProductColor` for that product.
   - Applied mixin to `CutReportSerializer`, `ProcessReportSerializer`, `KcsReportSerializer`, `FinishingReportSerializer`, `DefectReturnReportSerializer`, and `SampleTakeReportSerializer`.
   - Added explicit numeric bounds (`min_value=0` for output stages; `min_value=1` for `xuong`, `to`, `so_luong_tra`, `so_luong_lay`).
   - Enforced `nguoi_nhap` as read-only across all report serializers.
3. **`Working/api/views.py`**:
   - Configured `BaseTrackingViewSet.get_permissions()` to differentiate between list/retrieve, create, update/delete, and custom `receive` actions.
   - Enforced queryset scoping in `BaseTrackingViewSet.get_queryset()`: regular workers only see records where `nguoi_nhap == request.user`, while `PREMIUM`, `QUAN_LY`, and `KE_TOAN` see all records.
   - Implemented database-level pending filtering in `DefectReturnReportViewSet` and `SampleTakeReportViewSet` via `?is_pending=true` / `?is_pending=false`.
   - Hardened `receive` action with `transaction.atomic()` and `select_for_update()` row-level locking, preventing race conditions and over-receiving.
   - Implemented `CascadeConfigAPIView` providing a unified product-color mapping.
4. **`Working/api/urls.py`**:
   - Registered `path('config/cascade/', CascadeConfigAPIView.as_view(), name='config-cascade')`.

---

## 4. Permission Matrix

The hardened permission matrix for production report endpoints is:

| Role | CUT Write | PROCESS Write | KCS Write | FINISHING Write | EXC Create | EXC Receive | Report List Read | Dashboard Read |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **NHA_CAT** | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (Self only) | ❌ |
| **BASIC** | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ (Self only) | ❌ |
| **KCS** | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ✅ (Self only) | ❌ |
| **HOAN_THIEN** | ❌ | ❌ | ❌ | ✅ | ✅ | ✅ | ✅ (Self only) | ❌ |
| **QUAN_LY** | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ (All) | ✅ |
| **PREMIUM** | ✅ | ✅ | ✅ | ✅ | ❌ | ✅ | ✅ (All) | ✅ |
| **KE_TOAN** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (All, read-only) | ✅ |
| **KHO** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Unauthenticated** | ❌ (401) | ❌ (401) | ❌ (401) | ❌ (401) | ❌ (401) | ❌ (401) | ❌ (401) | ❌ (401) |

---

## 5. Ownership / Queryset Isolation

* **Queryset Level**: `BaseTrackingViewSet.get_queryset()` filters by `nguoi_nhap=request.user` for worker roles (`NHA_CAT`, `BASIC`, `KCS`, `HOAN_THIEN`).
* **List Endpoint**: Worker A cannot see Worker B's records in `GET /reports/<endpoint>/` (returns only Worker A's items).
* **Detail & Mutation Endpoints**: When Worker B attempts to access Worker A's report by ID via `GET`, `PATCH`, `PUT`, or `DELETE`, Django returns **`HTTP 404 NOT FOUND`** rather than `403 FORBIDDEN`. This ensures zero information leakage regarding whether an object ID exists.
* **Management Access**: `PREMIUM`, `QUAN_LY`, and `KE_TOAN` bypass user-level filtering and can view full organization reports.

---

## 6. Product-Color Validation

Implemented via `ProductColorValidationMixin`:
* **Validation Rule**:
  1. `ma_hang` must match an existing record in `Working.models.Product`.
  2. `mau` must match an existing `Working.models.ProductColor` associated with that product (`product__name=ma_hang, name=mau`).
* **Behavior**:
  - Valid pair (e.g. `ma_hang="A"`, `mau="Red"`): Allowed (HTTP 201 / HTTP 200).
  - Invalid color for valid product (e.g. `ma_hang="A"`, `mau="Green"`): Rejected with HTTP 400 (`{'mau': "Màu 'Green' không thuộc mã hàng 'A'."}`).
  - Nonexistent product: Rejected with HTTP 400 (`{'ma_hang': "Mã hàng 'XYZ' không tồn tại."}`).
  - Partial updates (PATCH): If only `mau` is updated, the mixin fetches the existing `instance.ma_hang` to validate the combination.
* **Coverage**: Applied across all 6 data-entry serializers (`CutReportSerializer`, `ProcessReportSerializer`, `KcsReportSerializer`, `FinishingReportSerializer`, `DefectReturnReportSerializer`, `SampleTakeReportSerializer`).

---

## 7. Numeric Validation Audit

Audit of quantity fields across models and serializers:

| Serializer / Field | Field Type | Validation Rules | Error Response |
| :--- | :--- | :--- | :--- |
| `CutReportSerializer` (`cat_chinh`, `cat_lot`, `cat_mex`, `cat_bong`) | PositiveIntegerField | `min_value=0`, default 0 | HTTP 400 if `< 0` |
| `ProcessReportSerializer` (`xuong`, `to`) | PositiveIntegerField | `required=True`, `min_value=1` | HTTP 400 if `<= 0` |
| `ProcessReportSerializer` (`nhan_btp` .. `nhap_hoan_thien`) | PositiveIntegerField | `min_value=0`, default 0 | HTTP 400 if `< 0` |
| `KcsReportSerializer` (`xuong`, `to`) | PositiveIntegerField | `required=True`, `min_value=1` | HTTP 400 if `<= 0` |
| `KcsReportSerializer` (`qua_tay`, `dat`, `loi`, `tong_dat`) | PositiveIntegerField | `min_value=0`, default 0 | HTTP 400 if `< 0` |
| `FinishingReportSerializer` (`the_bai`, `gap_hang`, `treo_dong_thung`) | PositiveIntegerField | `min_value=0`, default 0 | HTTP 400 if `< 0` |
| `DefectReturnReportSerializer` (`xuong`, `to`, `so_luong_tra`) | PositiveIntegerField | `required=True`, `min_value=1` | HTTP 400 if `<= 0` |
| `SampleTakeReportSerializer` (`so_luong_lay`) | PositiveIntegerField | `required=True`, `min_value=1` | HTTP 400 if `<= 0` |

*Note on business relationships*: Relationships like `qua_tay = dat + loi` were audited against legacy forms and confirmed to be display calculations, not hard form validation rejections. In keeping with Task E, no artificial restrictions were introduced.

---

## 8. Exception API Authorization

* **Ticket Creation**: `IsFinishingTicketCreator` permits only `role == 'HOAN_THIEN'`. Attempts by `QUAN_LY`, `PREMIUM`, or other workers to create defect return or sample tickets return HTTP 403 Forbidden.
* **Receive Action**: `IsFinishingWorker` permits `HOAN_THIEN`, `QUAN_LY`, and `PREMIUM`. Workers from May, Cắt, or Kho are denied (HTTP 403).

---

## 9. Exception Pending Filtering

Implemented directly in the database queryset for `DefectReturnReportViewSet` and `SampleTakeReportViewSet`:
* `?is_pending=true`:
  - Defect tickets: `qs.filter(so_luong_tra__gt=F('so_luong_nhan_lai'))`
  - Sample tickets: `qs.filter(so_luong_lay__gt=F('so_luong_nhan_lai'))`
* `?is_pending=false`:
  - Defect tickets: `qs.filter(so_luong_tra__lte=F('so_luong_nhan_lai'))`
  - Sample tickets: `qs.filter(so_luong_lay__lte=F('so_luong_nhan_lai'))`
* Parameter omitted: Returns all records for backward compatibility.

---

## 10. Exception Transaction / Concurrency Protection

The `receive` custom action on `DefectReturnReportViewSet` and `SampleTakeReportViewSet` enforces ACID guarantees:
1. `transaction.atomic()` creates an isolated database transaction.
2. `select_for_update()` locks the target report row in the database.
3. Calculates `so_luong_treo = max(0, report.so_luong_tra - report.so_luong_nhan_lai)`.
4. If `quantity > so_luong_treo`, returns HTTP 400 Bad Request immediately without updating the report or logging.
5. Increments `report.so_luong_nhan_lai += quantity` and saves.
6. Creates a `DefectReceiveLog` / `SampleReceiveLog` record within the same transaction.
7. Commits the transaction and returns the updated `so_luong_nhan_lai` and remaining `so_luong_treo`.

---

## 11. Cascade Endpoint

Added `CascadeConfigAPIView` mapped to `GET /api/v1/working/config/cascade/`:
* **Permissions**: `[IsAppUser]` (any authenticated approved user).
* **Response Schema**:
  ```json
  {
    "cascade": {
      "Product A": ["Red", "Yellow"],
      "Product C": ["Green"]
    },
    "products": [
      {
        "id": 1,
        "name": "Product A",
        "colors": [
          {"id": 1, "name": "Red", "quantity": 500},
          {"id": 2, "name": "Yellow", "quantity": 500}
        ]
      }
    ]
  }
  ```
* **Performance**: Optimized with `Product.objects.prefetch_related('colors').all()`.

---

## 12. Tests Added

A comprehensive suite of 12 new automated test methods was added to `Working/api/tests.py`:
1. `test_unauthenticated_requests`: Tests that unauthenticated requests to worker and cascade endpoints return HTTP 401.
2. `test_worker_role_permission_matrix_create`: Tests all 8 roles against all 4 production report creation endpoints.
3. `test_ke_toan_read_only_and_write_blocked`: Verifies `KE_TOAN` can read report lists but cannot write to reports or exceptions.
4. `test_worker_ownership_and_queryset_isolation`: Verifies Worker A can list/retrieve, Worker B gets 404 on Worker A's report, and manager/admin have full access.
5. `test_nguoi_nhap_anti_spoofing_and_immutability`: Verifies `nguoi_nhap` cannot be set or modified by client payloads.
6. `test_product_color_validation_all_serializers`: Tests valid pair (201), invalid color (400), nonexistent product (400), and invalid patch (400) across all 6 serializers.
7. `test_numeric_bounds_validation`: Tests rejection of negative numbers and zero values for workshop/team fields.
8. `test_exception_authorization_matrix`: Verifies `HOAN_THIEN` only creation, and `HOAN_THIEN`/`QUAN_LY`/`PREMIUM` receive actions.
9. `test_exception_pending_filtering`: Tests `?is_pending=true` and `?is_pending=false` on defect and sample reports.
10. `test_exception_atomic_receive_and_over_receive`: Tests rejection of over-receiving and verifies database integrity.
11. `test_cascade_config_endpoint`: Tests response payload, keys, and values of the cascade endpoint.
12. `test_legacy_url_compatibility_smoke`: Verifies legacy Django URLs return HTTP 200 / 302 with session authentication.

---

## 13. Test Results

### Automated Test Execution

1. **`python manage.py check`**:
   ```text
   System check identified no issues (0 silenced).
   Result: OK (Exit Code 0)
   ```

2. **`python manage.py makemigrations --check`**:
   ```text
   No changes detected
   Result: OK (Exit Code 0)
   ```

3. **`python manage.py test Working.api.tests`**:
   ```text
   Ran 25 tests in 1.287s
   OK
   Result: 25/25 PASSED (100%)
   ```

4. **`python manage.py test Working.tests`**:
   ```text
   Ran 19 tests in 1.427s
   OK
   Result: 19/19 PASSED (100%)
   ```

Total tests in `Working` application: **44 tests, 0 failures, 0 errors**.

---

## 14. Dashboard Regression Results

All existing dashboard endpoints were verified to ensure zero regression:
* `GET /api/v1/working/dashboards/tracking/`: Verified with full 7-stage cumulative calculations, negative balance calculations, and `ma_hang`/`mau` filtering.
* `GET /api/v1/working/dashboards/cut/`: Verified.
* `GET /api/v1/working/dashboards/process/`: Verified.
* `GET /api/v1/working/dashboards/kcs/`: Verified.
* `GET /api/v1/working/dashboards/finishing/`: Verified.
* Report list cumulative query params (`?with_totals=true`): Verified for Cut, Process, KCS, and Finishing activity logs.

---

## 15. Legacy Compatibility

The following legacy Django URLs remain 100% untouched and functional:
* `/` (Dashboard / Home)
* `/list/` (Process Report List)
* `/cut/` & `/cut/list/` (Cut Data Entry & List)
* `/kcs/` & `/kcs/list/` (KCS Data Entry & List)
* `/finishing/` & `/finishing/list/` (Finishing Data Entry & List)
* `/finishing/ngoai-le/` (Exceptions Entry & Overview)
* `/finishing/tra-hang/nhan-lai/<id>/` (Defect Receive Legacy)
* `/finishing/lay-mau/nhan-lai/<id>/` (Sample Receive Legacy)

All legacy templates (`Working/templates/working/`) and views (`Working/views.py`) remain in place.

---

## 16. Files Modified

```text
Production files modified:
- Working/api/permissions.py
- Working/api/serializers.py
- Working/api/views.py
- Working/api/urls.py

Test files modified:
- Working/api/tests.py

Documentation files created:
- docs/phase4d_1_worker_api_hardening.md
```

---

## 17. Files Not Modified

* **Database Models**: `Working/models.py` (0 changes).
* **Migrations**: `Working/migrations/` (0 new migrations created).
* **Legacy Views & Forms**: `Working/views.py`, `Working/forms.py` (0 changes).
* **Legacy Templates**: All files in `Working/templates/` (0 changes).
* **Frontend React Code**: `frontend/src/` (0 changes, strictly preserved for Phase 4D-2).

---

## 18. Remaining Risks

* **Client Caching**: When React UI begins using `GET /config/cascade/` in Phase 4D-2, client state must refresh when catalog products or colors are updated by administrators.
* **Mobile Viewport Concurrency**: Worker forms in Phase 4D-2 must disable submit buttons on submit to prevent rapid duplicate clicks from low-end mobile devices.

---

## 19. Phase 4D-2 Entry Criteria

Phase 4D-1 provides the complete foundation required to begin Phase 4D-2:
1. ✅ Worker permissions and roles are strictly bounded and tested.
2. ✅ Queryset-level ownership isolation returns HTTP 404 on cross-worker detail access.
3. ✅ Product-color validation prevents invalid catalog data entry across all report types.
4. ✅ Exception ticketing and receive flows are atomic and concurrency-safe.
5. ✅ Cascade configuration endpoint is available for React form dropdowns.
6. ✅ All 44 Working tests pass with zero schema migrations.

---

## 20. Final Verdict

# PASS
