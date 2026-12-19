# Feature Implementation Workflow

> **Note:** For the current full Django + DRF + React workflow, follow the `pm-feature-and-fix` skill (`.agents/skills/pm-feature-and-fix/SKILL.md`), `pm-role-parity`, and `pm-browser-verify`.

Use this process: **Analyze → Plan → Implement → Verify → Record Lesson Learned → Report**.

## Quick Checklist

1. Read `AGENTS.md` and `lesson_learn/README.md`.
2. Inspect related code across `Working/`, `Accounting/`, `Inventory/`, `ProcessMonitoring/api/`, and `frontend/src/`.
3. Check role permissions across all 8 roles (`PREMIUM`, `QUAN_LY`, `KE_TOAN`, `KHO`, `NHA_CAT`, `BASIC`, `KCS`, `HOAN_THIEN`).
4. Implement the minimal change (use `useRef` double-submit locks, `loading` guards in `useEffect`, camelCase SVG props, `select_related()`/`prefetch_related()`).
5. Verify according to the **Tier 1 / Tier 2 / Tier 3** matrix in `AGENTS.md`:
   - Tier 1 (low): `cd frontend; npm run build` + targeted UI check.
   - Tier 2 (medium) & Tier 3 (high):
     - `..\virtualenv\Scripts\python.exe manage.py check`
     - `..\virtualenv\Scripts\python.exe manage.py makemigrations --check --dry-run`
     - `..\virtualenv\Scripts\python.exe manage.py test` (**105+ tests PASS**, add `APITestCase` for new logic/permissions)
     - `cd frontend; npm run build`
     - `node .agents/skills/pm-browser-verify/scripts/verify_full_parity.mjs` (mandatory for Tier 3 or shared flows; use `browser-verifier` for new E2E checks with `try/finally` DB cleanup, `APP_BUG`/`TEST_ISSUE`/`ENV_ISSUE` classification, max 3 Dev ↔ QA loops)
6. Update `lesson_learn/README.md` if any real bug was found and fixed.
7. Report changed files, exact verification outputs, and any remaining caveats.
