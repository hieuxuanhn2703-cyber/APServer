# Legacy Django Template Frontend Instructions

**Status**: PARALLEL / LEGACY (React at `frontend/` is active for all 22 migrated routes; see `react.md` and `AGENTS.md`).

> Apply these rules when editing existing Django HTML templates (`Working/templates/`, `Accounting/templates/`, `Inventory/templates/`) such as `/register/` or legacy views kept for backward compatibility.

## Stack

- **HTML**: Django Templates (`{% load static %}`, `{% csrf_token %}`, `dashboard_tags`)
- **CSS**: Vanilla CSS (`Working/static/working/css/premium.css`)
- **JS**: Vanilla JS (`cascade_select.js`, `numeric_input.js`)
- Do not introduce CSS/JS frameworks into Django templates.

## Rules

- Preserve existing layouts, colors, classes (`.entry-card`, `.btn-entry-submit`, `.entry-grid`), and responsive behavior (`max-width: 640px` single-column for `grid-cols-2`/`grid-cols-3`, 2-column for `grid-cols-4`).
- Table styling: zebra striping, hover highlights, uppercase sticky headers.
- Use `?next={{ request.path }}` on edit forms to return to the original context.
- Role-based UI restrictions:
  - `PREMIUM` must not see `Quy trình sản xuất` data entry links in the sidebar.
  - `PREMIUM` and `QUAN_LY` must not have Change Password / Logout buttons exposed on **edit** pages (only in the main sidebar footer).
- Always pass `"config": load_config()` and render `{{ config|json_script:"config-data" }}` on templates using `cascade_select.js`.
- Keep Django template tags (`{% ... %}`, `{{ ... }}`) on single lines to avoid formatter `TemplateSyntaxError`.
