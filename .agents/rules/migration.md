# Django to React Migration Status

**Status**: **COMPLETED** — Full React 18 + DRF migration finished (including `/register`, JWT Excel exports, and Excel-style column filtering); legacy Django UI templates/views/static files have been removed.

## Architecture

`React Frontend (localhost:5173) -> HTTP/REST API (/api/v1/, JWT) -> Django Backend (localhost:8000) -> MySQL (process_monitoring)`

## Rules

- **Parallel Running**: Keep legacy Django views and templates operational until explicitly approved to remove them.
- **Role Parity**: Follow `AGENTS.md` Section 3 and `.agents/skills/pm-role-parity/SKILL.md` for every route, sidebar link, and API permission.
- **Data Integrity**: APIs and legacy views must enforce identical business rules, ownership (`request.user`), and permissions.
- **Routing**: API routes live under `/api/v1/`; React SPA routes live in `frontend/src/routes/AppRoutes.jsx`.
