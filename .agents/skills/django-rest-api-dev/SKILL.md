---
name: django-rest-api-dev
description: Instructions for maintaining and extending DRF serializers, permissions, and views that respect the custom AppUser model.
---

# Django REST API Development

## Status
IMPLEMENTED under `/api/v1/` (`ProcessMonitoring/api/`, `Working/api/`, `Accounting/api/`, `Inventory/api/`).

## Guidelines
1. **Serializers**: Return nested user/object info for `GET` reads; never trust client-supplied `nguoi_nhap` or `nguoi_xuat` (set from `request.user` in `perform_create()`).
2. **Permissions**: Enforce the exact 8-role matrix in `AGENTS.md` Section 3 using explicit DRF permission classes (never expose financial/pricing endpoints like `ProductPriceViewSet` via bare `IsAppUser`).
3. **Pagination**: Default `PageNumberPagination` has `PAGE_SIZE = 20`. Do not assume `?page_size=1000` works unless explicitly enabled.
4. **Dates & Numbers**: Use timezone-aware `parse_date_range` (`Working/services.py`) for `DateTimeField` filtering and reject `NaN`/`Inf`/invalid dates with HTTP `400`.
5. **Performance**: Use `select_related()` / `prefetch_related()` and guard with `assertNumQueries` where appropriate.
6. **Tests**: Add `APITestCase` coverage for validation, `403` role checks, ownership, and edge cases; run `..\virtualenv\Scripts\python.exe manage.py test`.
