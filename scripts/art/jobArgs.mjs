// The --job path's flags that take a value. A missing value used to swallow the next flag:
// `--job --dry-run` looked for a job named "--dry-run".
export const JOB_VALUE_FLAGS = ['job', 'candidates', 'reroll', 'cache', 'port'];

export function jobArgProblems(argv) {
  return JOB_VALUE_FLAGS.filter((name) => {
    const i = argv.indexOf(`--${name}`);
    if (i === -1) return false;
    const v = argv[i + 1];
    return v === undefined || v.startsWith('--');
  }).map(name => `--${name} needs a value`);
}
