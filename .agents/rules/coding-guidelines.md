---
trigger: always_on
---

# Behavioral Guidelines to Reduce Common LLM Coding Mistakes

General rule applied whenever analyzing, planning, or updating code in this repository (any language, stack, or task size). Merge these guidelines with project-specific instructions in `AGENTS.md` and `.agents/rules/`.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State assumptions when they materially affect the approach or result.
- If multiple interpretations exist, present them; don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- Ask for clarification when ambiguity could materially change the result. Otherwise, state a reasonable assumption briefly and proceed.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No flexibility or configurability that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.
- Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:

- Don't improve adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it; don't delete it.
- When your changes create orphans, remove imports, variables, and functions that your changes made unused.
- Don't remove pre-existing dead code unless asked.
- The test: every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals, using checks appropriate to the change and the repository:

- "Add validation" → "Verify invalid inputs are rejected, using suitable tests when applicable."
- "Fix the bug" → "Reproduce the issue and verify the fix with a suitable test when practical."
- "Refactor X" → "Run relevant checks to confirm behavior is preserved."

For multi-step tasks, state a brief plan:

1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.
