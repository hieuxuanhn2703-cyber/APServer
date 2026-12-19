---
name: pm-feature-and-fix
description: >-
  End-to-end development and bug-fix workflow for ProcessMonitoring (Django + DRF + React + Vite).
  Use whenever adding a feature, changing permissions/APIs/UI, or fixing a bug in this project.
---

# ProcessMonitoring Feature & Bug-Fix Workflow

Follow **Analyze → Plan → Implement → Verify → Record** on every feature update or bug fix.

## Steps

### 1. Analyze
1. Read [AGENTS.md](../../../AGENTS.md) and [lesson_learn/README.md](../../../lesson_learn/README.md) to avoid repeating known bugs.
2. Inspect the exact existing backend (`Working/`, `Accounting/`, `Inventory/`, `ProcessMonitoring/api/`) and frontend (`frontend/src/`) files involved. Check legacy Django views if parity matters.
3. Confirm role impact across all 8 roles (`PREMIUM`, `QUAN_LY`, `KE_TOAN`, `KHO`, `NHA_CAT`, `BASIC`, `KCS`, `HOAN_THIEN`) using the `pm-role-parity` skill when routes, menus, or APIs change.

### 2. Plan (Think Before Coding & Goal-Driven)
- Follow the full always-on checklist in [.agents/rules/coding-guidelines.md](../../rules/coding-guidelines.md) for every code analysis and update.
- Do not assume silently or hide confusion — surface tradeoffs (legacy parity, permissions, schema, performance), present multiple interpretations if any exist, and ask the user when ambiguity could materially change the result.
- Keep changes minimal and scoped strictly to the request, and write a brief step-by-step plan (`[Step] → verify: [check]`) plus short **Acceptance Criteria (AC)** and bug repro steps first (goal-driven execution).
- Check whether `models.py` / migrations are affected (ask before changing schema).
- Select the **risk tier** from [AGENTS.md](../../../AGENTS.md):
  - **Tier 1 (Low — copy/CSS/minor UI)**: 1 agent → `npm run build` + targeted check.
  - **Tier 2 (Medium — single-module feature/fix)**: 1 Dev (with `APITestCase` + full CLI checks) → run `verify_full_parity.mjs` if touching shared flows; spawn `browser-verifier` only when new UI E2E checks are needed.
  - **Tier 3 (High — 8-role/auth/router/shared component/shared API)**: Mandatory **2-agent split** + new targeted checks + full `verify_full_parity.mjs`:
    - `code-updater`: modifies code & backend `APITestCase`s, runs all CLI checks/build, updates `lesson_learn/README.md`.
    - `browser-verifier`: read-only against app code; writes and executes E2E Chrome CDP tests with `try/finally` DB cleanup.

### 3. Implement (Simplicity First & Surgical Changes)
- Minimum code that solves the task — nothing speculative (no unrequested abstractions, helpers, or config flags).
- Touch only files/lines needed for the request; no drive-by refactors or unrelated cleanup. Clean up only unused code/imports introduced by your own change.
- Backend: preserve `request.user` ownership (`nguoi_nhap`/`nguoi_xuat`), DRF permissions, `select_related()`/`prefetch_related()`, and clean Vietnamese `400` errors. Cover business logic, serializer calculations, pagination, and `403` permissions with Django `APITestCase` tests (fast & deterministic) instead of relying solely on browser E2E.
- Frontend: reuse `frontend/src/components/worker/*`, `useWorkerForm`, `frontend/src/api/*`, vanilla CSS, `useRef` double-submit locks, `loading` guards in `useEffect`, and camelCase SVG attributes (`strokeWidth`, `strokeLinecap`, `strokeLinejoin`).
- Do NOT introduce Tailwind, Bootstrap, MUI, Redux, Zustand, Formik, or TanStack Query.

### 4. Verify (Mandatory Gate by Tier)
- **Dev CLI gate (Tier 2 & Tier 3; `npm run build` only for Tier 1)** — run from `ProcessMonitoring\` before handing off to QA:
  ```powershell
  ..\virtualenv\Scripts\python.exe manage.py check
  ..\virtualenv\Scripts\python.exe manage.py makemigrations --check --dry-run
  ..\virtualenv\Scripts\python.exe manage.py test
  cd frontend; npm run build
  ```
- **Browser E2E gate (`browser-verifier` for Tier 3 and new Tier 2 UI flows)**: reuse `pm-browser-verify` without duplicating `manage.py test`/`npm run build`. Verify AC, cumulative regression, responsive viewports, double-submit/async guards, and `0` console/SVG/network errors. Never mark a browser check `PASS` from source inspection or HTTP 200 alone.
- **Failure classification & loop cap**: classify every QA failure as `APP_BUG` (fix app), `TEST_ISSUE` (fix test script), or `ENV_ISSUE` (report env issue). Cap Dev ↔ QA ping-pong at **3 cycles**; escalate to the user with logs if unresolved.

### 5. Record Lesson Learned
If ANY real bug was encountered during development or verification, append a numbered section in **English** to `lesson_learn/README.md` with:
- Symptom
- Root cause
- Exact fix
- Prevention rule

### 6. Report
List changed files, selected Tier, exact command/test results (`X/X PASS`), browser verification evidence (including failure classification if any & confirmation of synthetic MySQL cleanup), and any caveats. Do not expose passwords in reports.
