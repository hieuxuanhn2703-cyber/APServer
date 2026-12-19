---
trigger: always_on
---

# React Frontend Instructions

**Status**: IMPLEMENTED (`frontend/`, React 18 + Vite 5 + React Router 6)

## Stack & Restrictions

- React 18 JSX, Vite 5, React Router 6, Vanilla CSS (`.css` files under `frontend/src/`), `AuthContext` + custom hooks (`useAuth`, `useRoles`, `useWorkerForm`, `useCascadeConfig`).
- **Not approved**: Tailwind, Bootstrap, MUI, Redux, Zustand, MobX, Formik, TanStack Query. Do not add them without explicit approval.

## Architecture

`React (localhost:5173)` → `REST API (/api/v1/)` → `Django Backend (localhost:8000)` → `MySQL (process_monitoring)`

- All data fetching/mutations go through `frontend/src/api/*` (`client.js`, `auth.js`, `working.js`, `accounting.js`, `inventory.js`).
- Never send `nguoi_nhap` or `nguoi_xuat` from client payloads.
- Always wrap protected routes in `<ProtectedRoute allowedRoles={[...]}>` matching backend permissions and `AGENTS.md`.
- Keep `Sidebar.jsx` and `HomeRedirect` aligned with the 8-role matrix in `AGENTS.md`.
- On explicit logout (`Sidebar.jsx`), clear router state (`navigate('/login', { replace: true, state: null })`) so shared-terminal user switching lands cleanly on the new user's home page.

## Reusable Components & Coding Rules

- Reuse `frontend/src/components/worker/*`: `WorkerFormShell`, `WorkerFormField`, `WorkerNumberInput`, `ProductColorCascade`, `FormErrorSummary`, `FormSubmitButton`, `FormSuccessCard`, `ReceiveExceptionModal`.
- **Synchronous double-submit guard**: Always use a `useRef` lock alongside `useState` for form/modal submits and delete confirmations.
- **Async mount guard**: In `useEffect` hooks validating pre-populated props against async data (e.g. `ProductColorCascade`), return early while `loading || error || Object.keys(data).length === 0`.
- **JSX SVG attributes**: Always use camelCase (`strokeWidth`, `strokeLinecap`, `strokeLinejoin`).
- **Responsive design**: Verify `390×844`, `768×1024`, and `1440×900` (`document.documentElement.scrollWidth <= window.innerWidth`). Collapse `.entry-grid` `grid-cols-2`/`grid-cols-3` to `1fr` and `grid-cols-4` to `repeat(2, 1fr)` on `<= 640px`; toggle desktop table vs mobile cards around `900px`.
- **Form edits**: Support `?next=` return context when editing from a list/dashboard page.
- **Pagination**: Remember DRF `PAGE_SIZE = 20`; use `fetchAllPages` helpers when dropdowns/price maps need full datasets.

## Definition of Done

1. Backend check/tests (`manage.py check`, `manage.py test`, `makemigrations --check --dry-run`) pass.
2. Frontend build (`cd frontend && npm run build`) passes.
3. Real Chrome CDP browser verification passes for new features + cumulative regression + responsive viewports + `0` console/SVG/network errors.
4. Any bug discovered and fixed is recorded in `lesson_learn/README.md`.
