# Project Overview

`ProcessMonitoring` is a manufacturing progress, inventory, and accounting platform with a Django + DRF backend and a React + Vite frontend running side-by-side during transition.

## Technology Stack (Current)

- **Python**: 3.14 inside sibling virtual environment `..\virtualenv` (`..\virtualenv\Scripts\python.exe`).
- **Backend**: Django 6.0.6 + Django REST Framework 3.18.0 + `djangorestframework-simplejwt` + `django-cors-headers` + `django-filter`.
- **Database**: MySQL (`process_monitoring`, `localhost:3306`, `utf8mb4`).
- **Frontend (active migration target)**: React 18 + Vite 5 + React Router 6 + Vanilla CSS (`frontend/`, port `5173`).
- **Legacy Frontend (still maintained in parallel)**: Django Templates + Vanilla CSS/JS (port `8000`).

## Project Structure

- `ProcessMonitoring/`: Django settings, root URLs, JWT auth API (`ProcessMonitoring/api/`).
- `Working/`: Users (`AppUser`), products/colors/sizes, production stage reports (Cut, Process, KCS, Finishing), exceptions (Defect Return, Sample Take), dashboards, and `Working/api/`.
- `Accounting/`: Pricing (`ProductPrice`), exports (`ExportReport`), payments (`PaymentReport`), team revenue, and `Accounting/api/`.
- `Inventory/`: Material receipts (`MaterialReceipt`), issues (`MaterialIssue`), stock summary, and `Inventory/api/`.
- `frontend/`: React 18 + Vite SPA (22 migrated feature routes across all 8 roles).
- `lesson_learn/`: Debugging knowledge base (`lesson_learn/README.md`) — update after every bug fix.
- `docs/`: Phase implementation & verification reports.
- `.agents/`: Project agent rules, skills, workflows, and hooks.

## General Coding Rules

- Understand existing code before changing it; prefer minimal, focused edits.
- Reuse existing backend services/serializers and React components/hooks.
- Do not remove existing legacy functionality without explicit approval.
- Keep `..\virtualenv\Scripts\python.exe manage.py test` (105+ tests) and `npm run build` green after every change.
