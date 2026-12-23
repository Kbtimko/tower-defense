# Story Banner Dismiss Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hidden story banner can neither run a stale dismiss callback nor take keyboard focus.

**Architecture:** One file. `StoryManager.hideBanner()` clears the callback and makes the banner `inert`; `showBanner()` removes `inert`; the dismiss click reads the callback before hiding; the constructor syncs `inert` to `.visible`.

**Tech Stack:** Vanilla ES modules, Vitest 2 with jsdom (globals).

**Spec:** `docs/superpowers/specs/2026-12-03-story-banner-dismiss-design.md`

## Global Constraints

- Only `src/systems/StoryManager.js` and `src/systems/StoryManager.test.js` change. `GameScene.js` and `index.html` are untouched.
- `inert` is set and removed with `toggleAttribute('inert', bool)` / `hasAttribute('inert')`, not the `.inert` property, because jsdom doesn't implement it.
- The dismiss click calls a callback at most once per `showBanner`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

- **A dismiss callback that shows the next banner** must re-arm it. Clearing must happen before the callback, never after (Task 1 chain test).
- **A send, then the ✕:** no callback (Task 1).
- **A double activation** of a focused ✕: one callback (Task 1).
- **A banner already visible when a new `StoryManager` is built** must not be made inert (Task 1).

---

### Task 1: clear on hide, read before hiding, inert while hidden

**Files:**
- Modify: `src/systems/StoryManager.js`
- Test: `src/systems/StoryManager.test.js`

**Interfaces:**
- Produces: unchanged public API (`showBanner(panel, onDismiss)`, `hideBanner()`). Behaviour as in Global Constraints.

- [ ] **Step 1: Write the failing tests.** Append them to `StoryManager.test.js`. They reuse its `PANELS` and `beforeEach(buildBannerDOM)`.

```js
describe('StoryManager banner dismiss (#78)', () => {
  const P1 = { headline: 'One', body: 'first' };
  const P2 = { headline: 'Two', body: 'second' };
  const banner = () => document.getElementById('story-banner');
  const dismiss = () => document.getElementById('story-dismiss').click();

  it('a dismiss hides the banner and calls its callback once', () => {
    const sm = new StoryManager(PANELS);
    const cb = vi.fn();
    sm.showBanner(P1, cb);
    dismiss();
    expect(cb).toHaveBeenCalledTimes(1);
    expect(banner().classList.contains('visible')).toBe(false);
  });

  it('a callback that shows the next banner re-arms it', () => {
    const sm = new StoryManager(PANELS);
    const second = vi.fn();
    sm.showBanner(P1, () => sm.showBanner(P2, second));
    dismiss();
    expect(banner().classList.contains('visible')).toBe(true);
    expect(document.getElementById('story-headline').textContent).toBe('Two');
    dismiss();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('a hide that is not a dismiss (a send) leaves no callback for the ✕', () => {
    const sm = new StoryManager(PANELS);
    const cb = vi.fn();
    sm.showBanner(P1, cb);
    sm.hideBanner();
    dismiss();
    expect(cb).not.toHaveBeenCalled();
  });

  it('a second activation of the ✕ after a dismiss does nothing', () => {
    const sm = new StoryManager(PANELS);
    const cb = vi.fn();
    sm.showBanner(P1, cb);
    dismiss();
    dismiss();
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it('is inert while hidden and not while shown', () => {
    const sm = new StoryManager(PANELS);
    expect(banner().hasAttribute('inert')).toBe(true);
    sm.showBanner(P1, () => {});
    expect(banner().hasAttribute('inert')).toBe(false);
    sm.hideBanner();
    expect(banner().hasAttribute('inert')).toBe(true);
  });

  it('does not make an already visible banner inert on construction', () => {
    banner().classList.add('visible');
    new StoryManager(PANELS);
    expect(banner().hasAttribute('inert')).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to verify they fail.**
Run: `npx vitest run src/systems/StoryManager.test.js`
Expected: FAIL.
- "a hide that is not a dismiss" fails: the callback is called.
- The inert tests fail: the attribute is never set.
- "a dismiss hides…" and "re-arms" may already pass, because they pin today's behaviour. Say which ones in the report.

- [ ] **Step 3: Implement** in `StoryManager.js`, following the Architecture line and the Global Constraints. Add a one-line *why* comment on each of the three changes:
- a hide that isn't a dismiss abandons the sequence;
- read the callback first so a chained `showBanner` re-arms;
- the hidden banner is off-screen but would still be a tab stop.

- [ ] **Step 4: Run them to verify they pass.**
Run: `npx vitest run src/systems/StoryManager.test.js`
Expected: PASS.

- [ ] **Step 5: Mutation check.** Paste each failure into the report, then revert.
- (i) Clear `_onDismiss` *after* calling the callback in the click handler, instead of reading it first. Expected: "re-arms" fails.
- (ii) Stop clearing in `hideBanner`. Expected: "a hide that is not a dismiss" fails.
- (iii) In the constructor, always set `inert`. Expected: "does not make an already visible banner inert" fails.

- [ ] **Step 6: Run the full suite.** Run `npm test > /private/tmp/claude-501/-Users-keithtimko-projects-tower-defense/8a95f03b-58d2-452c-b9a7-6b7e063ddf52/scratchpad/t78-task1.log 2>&1; echo EXIT $?`. Expected: `EXIT 0`. Report the test and file counts.

- [ ] **Step 7: Commit** (the controller commits).

```bash
git add src/systems/StoryManager.js src/systems/StoryManager.test.js
git commit -m "fix(story): no stale banner dismiss, hidden banner out of the tab order (#78)"
```
