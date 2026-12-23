# 2026-12-13 — no-undef lint over src/

**Accomplished:**
- **#87 shipped:** opened PR #173, which the user merged on 2026-12-12.
- **GitHub accounts (2026-12-12):** the gh CLI is split per profile. `Kbtimko` is the default everywhere. `opst2` lives only in `~/.config/gh-ten2`, with a file-stored token. `~/.gitconfig-ten2` (included last) pins `~/clients/ten2/` to it. `gh auth logout` revoked `opst2`'s token, so the user must re-login ten2 once.
- **#96 shipped** on `chore/96-lint-src` (PR into `visual/integration`):
  - **Config:** `no-undef` over `src/` with per-runtime globals: game code browser, `src/assets` + `itchPackage.js` Node, tests and helpers browser + Node + vitest.
  - **Script and tests:** `npm run lint` is `eslint scripts src`, and the suite test reads its targets from it.
  - **Live A/B:** a planted `process.env` in `src/systems/fireRateMods.js` passes base lint and fails head.
  - **Build and suite:** the production build is byte-identical. Suite: 4423 tests in 277 files.

**Decisions made:**
- **Game code gets all of `globals.browser`:** `name`/`status` really exist in the browser, so they don't throw.
- **Node modules excluded by `ignores`:** flat config merges globals across objects.
- **Final-review Minor 1 → #97:** Node-only `src/sim`, script-only `src/systems` helpers, and `src/data` shared with `scripts/` are linted as browser code. A derived import-set lint beats a hand list.
- **Minor 2 fixed:** the clean-run test moved out of the #87 describe.

**Where we left off:** PR open into `visual/integration`. Next ready `[auto]`: #97. With the user:
- the ten2 gh re-login;
- #67, #82;
- 6.4 publish (G5);
- G3 with the #30 playtest.
