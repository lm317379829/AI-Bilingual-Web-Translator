# BFCache Floating Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use subagent-driven-development (recommended) or executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Keep the translation floating button and its page listeners available when a page returns from the browser back/forward cache.

**Architecture:** Replace the one-shot unconditional `pagehide` cleanup with a handler that ignores `persisted: true`, then runs and unregisters itself when `persisted: false`. No `pageshow` re-mount is needed because BFCache restores the existing document and UI.

**Tech Stack:** Bundled JavaScript userscript, Node.js built-in `node:test` and `node:vm`; Edge/Playwright for a browser lifecycle check.

**Spec:** `docs/superpowers/specs/2026-12-16-bfcache-floating-button-design.md`

## Global Constraints

- Edit the existing `Translate.js` userscript and its existing Node regression suite; add no dependencies.
- Keep browser API objects and existing translation behavior unchanged.
- Do not push GitHub without an explicit user request.

## Review Focus

- BFCache `pagehide` (`persisted: true`) keeps the control mounted and the keyboard listener registered; test `BFCache pagehide preserves UI until a later ordinary pagehide`.
- `pageshow` after BFCache does not duplicate UI or listeners; include two `pageshow` events in the same test.
- A later ordinary `pagehide` (`persisted: false`) still runs cleanup after a BFCache return; assert the control unmounts and the keyboard listener is removed in the same test.
- Ordinary non-persisted `pagehide` on a fresh page still cleans up; test `ordinary pagehide disposes page UI`.
- An event without a truthy `persisted` value follows the cleanup path; include `{}` in the ordinary-pagehide test.

---

### Task 1: Preserve the page across BFCache restoration

**Files:**
- Modify: `translation.test.cjs`
- Modify: `Translate.js:3201-3227`

**Interfaces:**
- Test harness: extend `setup()` with `initMainLifecycle(): void`, `dispatchWindowEvent(type, event): void`, `windowListenerCount(type): number`, and `floatingButtonMountCount: number`. The harness stubs the button mount and tracks its unmount.
- Production: the `pagehide` callback consumes the event; it returns without cleanup when `event.persisted` is truthy, and otherwise calls `dispose()` and removes its own listener.

- [ ] **Step 1: Add failing lifecycle regression tests**

  Test `BFCache pagehide preserves UI until a later ordinary pagehide`: initialize the page, dispatch `pagehide` with `{ persisted: true }`, dispatch `pageshow` twice, assert `floatingButtonMountCount === 1`, `windowListenerCount('keydown') === 1`, and `windowListenerCount('pagehide') === 1`; then dispatch `pagehide` with `{ persisted: false }` and assert the button and both listener counts are zero.

  Test `ordinary pagehide disposes page UI`: on fresh page instances, dispatch `{ persisted: false }` and `{}` respectively, then assert `floatingButtonMountCount === 0` and `windowListenerCount('keydown') === 0`.

- [ ] **Step 2: Run the lifecycle tests and verify the current code fails**

  Run: `node --test --test-name-pattern="pagehide" translation.test.cjs`

  Expected: the BFCache test fails because the current unconditional handler disposes on `{ persisted: true }`; ordinary cleanup assertions pass.

- [ ] **Step 3: Implement the persisted-aware `pagehide` handler in `Translate.js`**

  Keep the handler registered across `persisted: true` events (do not use `{ once: true }`). On a non-persisted event, call `dispose()` and remove the `pagehide` handler so cleanup happens once.

- [ ] **Step 4: Run the focused and complete regression suites**

  Run: `node --test --test-name-pattern="pagehide" translation.test.cjs`

  Expected: both lifecycle tests pass.

  Run: `node --test translation.test.cjs`

  Expected: all tests pass.

- [ ] **Step 5: Check userscript syntax**

  Run: `node --check Translate.js`

  Expected: exit code 0.

- [ ] **Step 6: Verify the Edge lifecycle**

  Run the existing temporary Edge reproduction with BFCache `pagehide`/`pageshow` events, plus the ordinary final `pagehide` case.

  Expected: the control remains mounted after restoration, is not duplicated, cleans up after a non-persisted hide, and the browser reports no page errors.

- [ ] **Step 7: Review and commit the local change**

  Run: `git diff --check`

  Expected: no whitespace errors. Review the final diff, then commit the source, regression tests, spec, and plan locally. Do not push.
