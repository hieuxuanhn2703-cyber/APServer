# Phase 4D-2B-BROWSER-RECOVERY: Cut Form Browser Verification Recovery

You are working on the existing `ProcessMonitoring` Django → React migration project.

Phase 4D-2B (Cut Form Migration) has already been implemented and backend verification has passed, but browser-based verification was blocked because the Playwright browser driver dependency failed to download with HTTP 404 from the CDN.

Your task is ONLY to recover the browser verification environment and execute the missing browser/responsive verification for Phase 4D-2B.

Do NOT migrate Process, KCS, Finishing, or Exception forms in this phase.

Do NOT redesign the Cut Form.

Do NOT modify Django business logic unless absolutely necessary to fix a verification-only infrastructure issue.

---

# 1. PROJECT CONTEXT

The project is a Django → React migration.

Target architecture:

Browser
↓
React Frontend
↓
Django REST API
↓
Django Service / Business Logic
↓
MySQL

Backend remains the source of truth for:

* authentication
* authorization
* ownership
* validation
* business rules
* database integrity

React is responsible for:

* UI
* UX validation
* form state
* API interaction
* displaying backend errors

Legacy Django UI must remain operational during migration.

---

# 2. CURRENT PHASE STATUS

Phase 4D-2A Worker Data Entry React Foundation:

* PASS
* Shared worker form components exist.
* `WorkerFormShell`
* `WorkerFormField`
* `WorkerNumberInput`
* `ProductColorCascade`
* `FormErrorSummary`
* `FormSubmitButton`
* `FormSuccessCard`
* `useWorkerForm`
* `useCascadeConfig`

Phase 4D-2B Cut Form Migration:

* React Cut Form implemented.
* `/working/to-cat` route implemented.
* `NHA_CAT` routing implemented.
* Backend/API verification passed.
* Ownership verification passed.
* Legacy Cut route verified HTTP 200.
* `Working.api.tests Working.tests`: 44/44 PASS.
* `npm run build`: PASS.

Current blocking issue:

* Browser verification CUT-01 → CUT-12 was not executed.
* Responsive verification at 390×844, 768×1024, 1440×900 was not executed.
* Previous browser attempt failed because Playwright driver download returned HTTP 404 from CDN.

Current Phase 4D-2B verdict:

* PASS WITH CONDITIONS

The only intended remaining condition is browser/responsive verification.

---

# 3. READ PROJECT RULES FIRST

Before touching anything:

1. Inspect:

   * `.agents/rules/frontend.md`
   * `.agents/rules/react.md`
   * all relevant `.agents` rules/workflows/skills for frontend/browser verification
2. Inspect the existing Phase 4D documentation.
3. Inspect the existing verification scripts.
4. Inspect the current React Cut Form implementation.

Do not assume the previous verification script is correct.

If project rules conflict with this prompt, follow the project rules unless doing so would make the verification impossible.

---

# 4. AUDIT BEFORE CHANGING ANYTHING

Inspect the actual current implementation.

At minimum inspect:

```text
frontend/src/pages/CutFormPage.jsx
frontend/src/routes/AppRoutes.jsx
frontend/src/components/layout/Sidebar.jsx
frontend/src/components/worker/*
frontend/src/api/working.js
```

Also inspect the existing browser verification scripts under:

```text
scratch/
```

and relevant package configuration:

```text
frontend/package.json
frontend/package-lock.json
```

Determine:

* Which browser automation framework is currently configured.
* Which browser executable is available locally.
* Whether Playwright is installed.
* Whether Playwright is trying to download a browser/driver.
* Whether an existing locally installed Chrome/Chromium can be reused.
* Whether the project already has a CDP-based verification approach.
* Whether the previous failure was caused by missing browser binaries, Playwright driver packages, network/CDN access, or the verification script itself.

Do not blindly run `playwright install` repeatedly.

---

# 5. BROWSER RECOVERY REQUIREMENTS

Recover browser automation using the least invasive approach.

Preferred strategy:

## Option A — Reuse an existing local Chrome/Chromium installation

If Google Chrome or Chromium is already installed, prefer connecting to or launching that browser rather than downloading another browser binary.

The project previously used a locally installed Chrome executable similar to:

```text
C:\Program Files\Google\Chrome\Application\chrome.exe
```

and CDP port:

```text
9222
```

Do not assume the exact path still exists. Detect the actual executable first.

If the project already has a working CDP verification convention, reuse it.

## Option B — Use an already installed Playwright browser

If a compatible Playwright browser is already installed locally, reuse it.

## Option C — Repair Playwright dependency

Only if necessary, diagnose the exact missing dependency and repair it.

Do not:

* disable verification,
* fake browser results,
* manually mark tests PASS,
* replace browser verification with HTTP requests,
* claim responsive verification from source inspection,
* claim CUT-01 → CUT-12 passed without actually executing them.

---

# 6. DO NOT CHANGE APPLICATION BEHAVIOR

During recovery, do NOT modify:

```text
Working/models.py
Working/views.py
Working/forms.py
```

Do not change:

* API validation
* permissions
* ownership rules
* serializers
* business logic
* database models
* migrations

Do not modify Cut Form behavior merely to make tests easier.

If a genuine application bug is discovered during browser testing:

1. Stop.
2. Record the exact failure.
3. Determine whether it is an existing implementation bug or an infrastructure issue.
4. Only make a code fix if it is clearly necessary and within Phase 4D-2B scope.
5. Re-run all relevant tests after any fix.
6. Clearly document the change.

Do not silently modify unrelated code.

---

# 7. START THE APPLICATION CORRECTLY

Use the existing project workflow.

The verification environment should have:

Backend:

```text
http://localhost:8000
```

React/Vite development server using the project's configured port.

Determine the actual frontend URL from the project configuration rather than assuming a port.

Ensure:

* Django is running.
* React/Vite is running.
* API requests from React reach Django correctly.
* Authentication works.
* No unrelated server errors are present.

Do not use Django `runserver` as proof that React browser verification passed.

---

# 8. VERIFY AUTHENTICATION

Use a real test account appropriate for the project.

The Cut Form requires:

```text
NHA_CAT
```

Verify that an authenticated NHA_CAT user can reach:

```text
/working/to-cat
```

Verify that the React application renders the Cut Form rather than:

* login page
* blank page
* error page
* unauthorized page

Do not expose passwords or secrets in the final report.

---

# 9. CUT FORM BROWSER TEST MATRIX

Execute the following tests against the actual running React application.

Do not merely inspect source code.

## CUT-01 — NHA_CAT Route Access

Expected:

* Authenticate as NHA_CAT.
* Navigate to `/working/to-cat`.
* Cut Form renders successfully.
* Correct page title/heading is visible.
* No console-breaking React error.

Result:

```text
PASS / FAIL
```

Record evidence.

---

## CUT-02 — Required Field Rendering

Verify the form contains:

```text
ngay_lam_viec
ma_hang
mau
cat_chinh
cat_lot
cat_mex
cat_bong
```

Expected:

* Date field visible.
* Product selector visible.
* Color selector visible.
* All four numeric fields visible.
* Submit button visible.

Result:

```text
PASS / FAIL
```

---

## CUT-03 — Product → Color Cascade

Perform an actual interaction:

1. Open Product selector.
2. Select a valid product.
3. Wait for the cascade response.
4. Inspect Color selector.
5. Verify only valid colors for the selected product are available.
6. Select a valid color.

Expected:

* Cascade loads successfully.
* Color options correspond to selected product.
* No stale/invalid color remains selected.

Result:

```text
PASS / FAIL
```

---

## CUT-04 — Stale Color Clearing

Perform:

1. Select Product A.
2. Select Color A.
3. Change to Product B.
4. Inspect Color field.

Expected:

* Previous Color A is cleared if it is not valid for Product B.
* No stale color is submitted.

Result:

```text
PASS / FAIL
```

---

## CUT-05 — Numeric Input Behavior

Test all four numeric inputs:

```text
cat_chinh
cat_lot
cat_mex
cat_bong
```

Verify the behavior established by Phase 4D-2A:

1. Initial value is `0`.
2. Focus changes value to empty input state.
3. User enters a valid number.
4. Blur preserves valid number.
5. Empty blur returns to `0`.

Also test negative input behavior.

Expected:

* Negative quantity cannot be submitted as valid data.
* Numeric input behavior remains consistent with legacy behavior.
* No accidental string/NaN state reaches submission.

Result:

```text
PASS / FAIL
```

---

## CUT-06 — Date Input

Verify:

* Date field renders.
* Valid date can be entered/selected.
* Date is included in submission.
* Required date validation works.

If the legacy application has a default-date behavior, verify it against the actual implementation rather than assuming one.

Result:

```text
PASS / FAIL
```

---

## CUT-07 — Client-Side Required Validation

Attempt submission with required fields missing.

Expected:

* Form does not submit invalid data.
* Relevant validation errors appear in UI.
* No successful submission card appears.
* No unexpected server error appears.

Do not treat frontend validation as the security boundary.

Result:

```text
PASS / FAIL
```

---

## CUT-08 — Successful Cut Submission

Use valid:

* date
* product
* color
* cat_chinh
* cat_lot
* cat_mex
* cat_bong

Submit the form.

Expected:

* API request succeeds.
* HTTP response is `201`.
* UI enters success state.
* Success feedback is visible.
* No duplicate submission occurs.
* The record is actually persisted.

Where practical, verify persistence through the API/database without exposing secrets.

Result:

```text
PASS / FAIL
```

---

# 10. VERIFY REQUEST PAYLOAD

During CUT-08, inspect the actual network request.

Expected request contains the legitimate form fields:

```text
ngay_lam_viec
ma_hang
mau
cat_chinh
cat_lot
cat_mex
cat_bong
```

It MUST NOT contain:

```text
nguoi_nhap
```

This is critical.

The backend must remain responsible for:

```text
nguoi_nhap = request.user
```

Record this as:

```text
CUT-09 — Client does not transmit nguoi_nhap
PASS / FAIL
```

---

# 11. DUPLICATE SUBMISSION

Test rapid/double clicking on the submit button.

Expected:

* `useWorkerForm` prevents duplicate submission.
* Only one POST request is generated.
* UI shows submitting state appropriately.
* No duplicate CutReport is created as a result of the double-click.

Result:

```text
CUT-10 — PASS / FAIL
```

Do not confuse client-side duplicate-submit protection with server-side idempotency.

---

# 12. API ERROR DISPLAY

Trigger at least one backend validation failure through the React UI or controlled network manipulation.

Examples:

* invalid product/color combination
* invalid quantity
* missing/invalid field

Expected:

* API returns validation error.
* React displays the error using the existing error handling/foundation.
* No raw traceback is exposed.
* Form remains usable.

Result:

```text
CUT-11 — PASS / FAIL
```

---

# 13. ROLE / ACCESS VERIFICATION

Verify that a non-NHA_CAT worker cannot simply access the Cut Form through the frontend route and gain unauthorized write capability.

At minimum test one unauthorized role that is already defined by the project.

Expected:

* UI routing does not expose inappropriate Cut entry navigation.
* Direct access does not grant unauthorized backend write access.
* Backend remains authoritative.

Do not change permissions to make this test pass.

Result:

```text
CUT-12 — PASS / FAIL
```

---

# 14. RESPONSIVE VERIFICATION

Run actual browser verification at all three required viewport sizes.

## 390 × 844

Verify:

* No horizontal overflow.
* Form remains usable.
* Product and Color selectors usable.
* Numeric inputs usable.
* Submit button accessible.
* Error messages do not break layout.
* Success state remains readable.

## 768 × 1024

Verify the same.

## 1440 × 900

Verify the same.

Do not infer responsive correctness from CSS/source inspection.

Record:

```text
390x844: PASS / FAIL
768x1024: PASS / FAIL
1440x900: PASS / FAIL
```

If possible, capture screenshots as evidence.

---

# 15. CONSOLE / NETWORK HEALTH

During browser verification inspect:

* browser console
* failed network requests
* React runtime errors
* API 4xx/5xx responses unrelated to intentionally tested validation cases

Expected:

* No unexpected React runtime exceptions.
* No unexplained failed API calls.
* No repeated cascade requests caused by rendering loops.
* No obvious resource-loading failures.

Document any expected validation errors separately from unexpected errors.

---

# 16. REGRESSION CHECK

After Cut Form browser testing, verify that the migration did not break existing React routes.

At minimum verify:

```text
/
 /login
 /accounting
 /inventory
 /dashboard
```

Expected:

* Routes load successfully.
* No React runtime crash.
* Existing route protection remains intact.

Also verify legacy:

```text
/working/cut/
```

still returns HTTP 200.

Do not migrate or modify the legacy route.

---

# 17. BACKEND REGRESSION AFTER BROWSER TESTING

Run again after any application change:

```bash
python manage.py test Working.api.tests Working.tests
```

Expected:

```text
44/44 PASS
```

Also run:

```bash
npm run build
```

Expected:

```text
PASS
```

If the test count differs, do not automatically treat it as failure. Inspect the actual result and report the exact number.

---

# 18. VERIFY GIT / FILE SCOPE

Inspect the final diff.

Expected Phase 4D-2B scope remains limited to Cut Form/browser verification-related files.

Pay special attention to:

```text
frontend/src/pages/CutFormPage.jsx
frontend/src/routes/AppRoutes.jsx
frontend/src/components/layout/Sidebar.jsx
scratch/*
docs/*
```

Do not allow unrelated modifications to:

* Django business logic
* models
* migrations
* other worker forms
* accounting
* inventory
* production dashboard

If recovery only required verification-script changes, clearly distinguish them from application changes.

---

# 19. VERIFICATION SCRIPT QUALITY

If the existing browser verification script is broken because it assumes a downloadable Playwright browser, fix the verification infrastructure in the least invasive way.

The script should:

* detect/reuse a locally available browser where possible;
* fail clearly if browser infrastructure is unavailable;
* never silently skip tests;
* report individual CUT test results;
* report viewport results;
* exit non-zero when required verification fails;
* avoid hardcoded credentials;
* avoid committing secrets.

Do not create fake/mock browser results.

---

# 20. EVIDENCE REQUIREMENT

The final report MUST distinguish between:

### Actually executed

Examples:

```text
44/44 backend tests PASS
npm run build PASS
CUT-01 PASS
CUT-02 PASS
...
390x844 PASS
768x1024 PASS
1440x900 PASS
```

### Not executed

Explicitly state:

```text
NOT RUN
```

Do not use phrases such as:

* "should pass"
* "appears to work"
* "likely works"
* "verified conceptually"

for tests that were not actually executed.

---

# 21. UPDATE THE PHASE REPORT

Update:

```text
docs/phase4d_2b_cut_form_migration.md
```

Preserve the existing report structure where practical.

The report should contain:

```text
1. Executive Summary
2. Legacy Cut Form Audit
3. Field Parity Matrix
4. Backend/API Contract Verification
5. React Components Implemented
6. Routing
7. Validation Architecture
8. Ownership Verification
9. Error Handling
10. Responsive Verification
11. Browser Verification
12. Automated Test Results
13. Backend Behavior Verification
14. Legacy Regression
15. Files Changed
16. Files Not Changed
17. Known Caveats
18. Scope Deviations
19. Final Verdict
```

For Browser Verification, provide an explicit table:

```text
| Test | Result | Evidence |
|------|--------|----------|
| CUT-01 | PASS/FAIL | ... |
| CUT-02 | PASS/FAIL | ... |
| CUT-03 | PASS/FAIL | ... |
| CUT-04 | PASS/FAIL | ... |
| CUT-05 | PASS/FAIL | ... |
| CUT-06 | PASS/FAIL | ... |
| CUT-07 | PASS/FAIL | ... |
| CUT-08 | PASS/FAIL | ... |
| CUT-09 | PASS/FAIL | ... |
| CUT-10 | PASS/FAIL | ... |
| CUT-11 | PASS/FAIL | ... |
| CUT-12 | PASS/FAIL | ... |
```

For responsive verification:

```text
| Viewport | Result |
|----------|--------|
| 390x844 | PASS/FAIL |
| 768x1024 | PASS/FAIL |
| 1440x900 | PASS/FAIL |
```

---

# 22. FINAL VERDICT RULES

Use exactly one of these:

## PASS

Only if:

* CUT-01 through CUT-12 all actually executed and passed.
* Responsive 390×844 passed.
* Responsive 768×1024 passed.
* Responsive 1440×900 passed.
* Backend regression passes.
* `npm run build` passes.
* Legacy route regression passes.
* No unexplained browser/runtime failures remain.

## PASS WITH CONDITIONS

Use this only when:

* application/backend verification passes,
* but a non-application infrastructure limitation still prevents one or more required browser checks.

Clearly list exactly which checks remain unverified.

## BLOCKED

Use if:

* browser verification cannot be recovered,
* or a required application behavior fails,
* or test infrastructure prevents trustworthy verification.

Do NOT call the phase PASS if required browser tests were skipped.

---

# 23. IMPORTANT NON-GOALS

Do NOT:

* migrate Process Form;
* migrate KCS Form;
* migrate Finishing Form;
* migrate Exception Forms;
* modify Django models;
* create migrations;
* redesign WorkerFormShell;
* replace existing state management;
* introduce Redux/Zustand/MobX;
* introduce Tailwind/Bootstrap/MUI;
* change backend authorization;
* change database schema;
* remove legacy Django templates;
* remove `/working/cut/`;
* perform unrelated refactoring;
* fake browser verification.

This is strictly a browser verification recovery phase for Phase 4D-2B.

---

# 24. FINAL RESPONSE FORMAT

When finished, provide:

## A. Recovery Summary

Explain:

* what caused the previous Playwright failure;
* what recovery approach was used;
* whether an existing Chrome/Chromium/CDP installation was reused;
* whether any verification infrastructure files were changed.

## B. Browser Results

Provide exact:

```text
CUT-01: PASS/FAIL
...
CUT-12: PASS/FAIL
```

## C. Responsive Results

```text
390x844: PASS/FAIL
768x1024: PASS/FAIL
1440x900: PASS/FAIL
```

## D. Regression

Provide exact:

```text
Django tests: X/X PASS
npm run build: PASS/FAIL
Legacy /working/cut/: HTTP XXX
React route regression: PASS/FAIL
```

## E. Files Changed

List only actual files changed.

## F. Remaining Conditions

If any verification remains blocked, list it explicitly.

## G. Final Verdict

Use only:

```text
PASS
```

or

```text
PASS WITH CONDITIONS
```

or

```text
BLOCKED
```

Do not claim PASS merely because the implementation looks correct.

The objective is trustworthy evidence, not merely a successful-looking report.
