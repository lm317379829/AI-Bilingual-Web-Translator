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
- Modify: `Translate.js:3221-3232`

**Interfaces:**
- `setup()` exposes `initMainLifecycle()` to run the bundled page entry point with a stubbed button mount. Only `lifecyclePage()` adds the browser event fixture. It returns a context with `dispatchWindowEvent(type, properties)`, `windowListenerCount(type)`, `floatingButtonMountCount`, and `observerDisconnectCount`.
- Production: the `pagehide` callback consumes the event; it returns without cleanup when `event.persisted` is truthy, and otherwise calls `dispose()` and removes its own listener.

- [x] **Step 1: Add failing lifecycle regression tests**

  Test `BFCache pagehide preserves UI until a later ordinary pagehide`: initialize the page, dispatch `pagehide` with `{ persisted: true }`, dispatch `pageshow` twice, assert `floatingButtonMountCount === 1`, `windowListenerCount('keydown') === 1`, and `windowListenerCount('pagehide') === 1`; then dispatch `pagehide` with `{ persisted: false }` and assert the button and both listener counts are zero.

  Test `ordinary pagehide disposes page UI`: on fresh page instances, dispatch `{ persisted: false }` and `{}` respectively, then assert `floatingButtonMountCount === 0` and `windowListenerCount('keydown') === 0`.

- [x] **Step 2: Run the lifecycle tests and verify the original code fails**

  Run: `node --test --test-name-pattern="pagehide" translation.test.cjs`

  With the script from `4e379d7`, the BFCache test found zero mounted controls immediately after `pagehide` with `{ persisted: true }`. Ordinary cleanup passed.

- [x] **Step 3: Implement the persisted-aware `pagehide` handler in `Translate.js`**

  Keep the handler registered across `persisted: true` events (do not use `{ once: true }`). On a non-persisted event, call `dispose()` and remove the `pagehide` handler so cleanup happens once.

- [x] **Step 4: Run the focused and complete regression suites**

  Run: `node --test --test-name-pattern="pagehide" translation.test.cjs`

  Both lifecycle tests passed.

  Run: `node --test translation.test.cjs`

  All 25 tests passed with no skips.

- [x] **Step 5: Check userscript syntax**

  Run: `node --check Translate.js`

  The syntax check exited with code 0.

- [x] **Step 6: Verify the Edge lifecycle**

  Edge 159.0.4402.55 restored two local test pages during back, forward, and back navigation. Each trusted `pageshow` had `persisted` set to `true`. Each page kept its original button, the shortcut triggered a mocked translation, and the translation survived the second restoration. A synthetic non-persisted `pagehide` removed the button. Edge reported no page errors.

- [x] **Step 7: Review and commit the local change**

  Run: `git diff --check`

  The whitespace check passed. Local commit `d5b74aa` contains the fix, regression tests, spec, and plan.
