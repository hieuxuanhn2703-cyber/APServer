---
name: react-frontend-dev
description: >-
  Instructions for building and updating React 18 + Vite components in ProcessMonitoring
  matching the existing design system, reusable worker components, and API services.
---

# React Frontend Development (`frontend/`)

## Overview

React 18 + Vite 5 + React Router 6 is **implemented and active** at `frontend/` (`http://localhost:5173`), talking to Django REST Framework at `/api/v1/` (`http://localhost:8000`).

## Guidelines

1. **Styling Consistency**: Use Vanilla CSS matching existing tokens and classes in `frontend/src/index.css` (`.entry-card`, `.entry-grid`, `.btn-entry-submit`, `.btn-entry-list`, `.numeric-input`). Do NOT add Tailwind, Bootstrap, or MUI.
2. **State & Hooks**: Reuse `AuthContext` (`useAuth`), `useRoles`, `useWorkerForm` (includes synchronous `isSubmittingRef` double-submit lock), and `useCascadeConfig`. Do NOT add Redux, Zustand, MobX, Formik, or TanStack Query.
3. **Reusable Components**: Reuse `frontend/src/components/worker/*` (`WorkerFormShell`, `WorkerFormField`, `WorkerNumberInput`, `ProductColorCascade`, `FormErrorSummary`, `FormSubmitButton`, `FormSuccessCard`, `ReceiveExceptionModal`).
4. **API Layer**: Use `frontend/src/api/*` (`client.js`, `auth.js`, `working.js`, `accounting.js`, `inventory.js`). Never send `nguoi_nhap`/`nguoi_xuat` from client payloads. Handle DRF `PAGE_SIZE = 20` pagination.
5. **Known Traps**:
   - Guard `useEffect` checks against `loading || error || empty` before clearing pre-populated edit props (`ProductColorCascade`).
   - Always use camelCase SVG attributes in JSX (`strokeWidth`, `strokeLinecap`, `strokeLinejoin`).
   - Keep `Sidebar.jsx`, `HomeRedirect`, and `<ProtectedRoute allowedRoles={[...]}>` synchronized using the `pm-role-parity` skill.
6. **Verification**: Run `cd frontend; npm run build` and verify in real Chrome CDP using the `pm-browser-verify` skill.
