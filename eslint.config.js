// Scoped to no-undef over scripts/ and src/: #86 shipped a ReferenceError ('info' is not
// defined) in a Playwright capture script that no test ever executed, so this rule
// catches that class of bug statically. The page globals are listed one by one because
// they appear only inside page.evaluate() callbacks; spreading globals.browser would
// also bless names like `name` and `status` in Node code, hiding real undefined references.
// src/ is split by runtime: game code runs in the browser, src/assets and itchPackage run in
// Node, and tests/harnesses need browser + Node + vitest. Flat config merges `globals` across
// every matching object, so the browser object must `ignores` the Node files or they'd get both.
import globals from 'globals';

const PAGE_EVALUATE_GLOBALS = ['document', 'window', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'MutationObserver', 'location'];

const SRC_NODE = ['src/assets/**/*.js', 'src/systems/itchPackage.js'];
const SRC_TESTS = ['src/**/*.test.js', 'src/**/*.testutil.js', 'src/scenes/gameSceneHarness.js'];
const MODULE = { ecmaVersion: 'latest', sourceType: 'module' };

export default [
  {
    files: ['scripts/**/*.{js,mjs,cjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...globals.node, ...Object.fromEntries(PAGE_EVALUATE_GLOBALS.map(name => [name, 'readonly'])) },
    },
    rules: { 'no-undef': 'error' },
  },
  { files: ['src/**/*.js'], ignores: SRC_NODE, languageOptions: { ...MODULE, globals: globals.browser }, rules: { 'no-undef': 'error' } },
  { files: SRC_NODE, languageOptions: { ...MODULE, globals: globals.node }, rules: { 'no-undef': 'error' } },
  { files: SRC_TESTS, languageOptions: { ...MODULE, globals: { ...globals.browser, ...globals.node, ...globals.vitest } }, rules: { 'no-undef': 'error' } },
];
