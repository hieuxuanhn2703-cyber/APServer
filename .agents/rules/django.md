# Django Instructions

**Status**: IMPLEMENTED (`Django 6.0.6` + `DRF 3.18.0` + `MySQL`, pure API backend for React 18 SPA in `frontend/`).

## Architecture

- **Models:** `Working/models.py` (`ProcessReport`, `AppUser`, `FinishingReport`, `KcsReport`, `CutReport`, `DefectReturnReport`, `SampleTakeReport`, `Product`, `ProductColor`, `ProductSize`), `Accounting/models.py`, `Inventory/models.py`.
- **Services, Exports & APIs:** Business logic lives in `{Working,Accounting,Inventory}/services.py`; Excel workbook generators live in `{Working,Accounting}/excel_exports.py`; DRF APIs live in `{ProcessMonitoring,Working,Accounting,Inventory}/api/`. (Legacy Django HTML views, forms, templates, and static files have been removed.)
- **Authentication:** Custom `AppUser` model with **8 roles**: `PREMIUM`, `QUAN_LY`, `KE_TOAN`, `KHO`, `NHA_CAT`, `BASIC`, `KCS`, `HOAN_THIEN` (see `AGENTS.md` Section 3 for exact permissions).
- **Migrations:** Located in `Working/migrations/`, `Accounting/migrations/`, and `Inventory/migrations/`.
- **Testing:** Run `..\virtualenv\Scripts\python.exe manage.py test`.

## Rules

- Reuse existing models, services, serializers, and utilities; avoid duplicating logic.
- Do not modify database models or delete/rewrite migrations unless explicitly required and approved.
- Filter worker Excel exports and worker lists by `nguoi_nhap=current_user` for worker roles.
- Use `select_related()` / `prefetch_related()` to prevent N+1 queries (do not chain `.order_by()` onto prefetched managers).
- Wrap critical multi-step updates (e.g., receive flows) in `transaction.atomic()` + `select_for_update()`.
- Require `POST` (`@require_POST`) on destructive legacy delete views.
- Validate `next` / `HTTP_REFERER` redirects with `url_has_allowed_host_and_scheme()`.
- Always pass `"config": load_config()` to legacy templates using `cascade_select.js`.

## Validation Commands

- `..\virtualenv\Scripts\python.exe manage.py check`
- `..\virtualenv\Scripts\python.exe manage.py makemigrations --check --dry-run`
- `..\virtualenv\Scripts\python.exe manage.py test`
