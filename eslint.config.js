// Scoped to no-undef over scripts/ only: #86 shipped a ReferenceError ('info' is not
// defined) in a Playwright capture script that no test ever executed, so this rule
// catches that class of bug statically. The page globals are listed one by one because
// they appear only inside page.evaluate() callbacks; spreading globals.browser would
// also bless names like `name` and `status` in Node code, hiding real undefined references.
import globals from 'globals';

const PAGE_EVALUATE_GLOBALS = ['document', 'window', 'getComputedStyle', 'matchMedia', 'requestAnimationFrame', 'MutationObserver', 'location'];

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
];
