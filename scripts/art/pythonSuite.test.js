// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// The art pipeline's Python half (normalize.py, prepare_review.py, build sheets) has its own
// unittest files; running them here puts them in `npm test`. No skip when python3 is missing:
// a skipped suite reads as a pass. PYTHONDONTWRITEBYTECODE keeps __pycache__ out of scripts/.
const DIR = fileURLToPath(new URL('.', import.meta.url));
const MODULES = readdirSync(DIR).filter(f => /^test_.*\.py$/.test(f)).map(f => f.slice(0, -3));

describe('art pipeline Python unittests', () => {
  it('pass, and every test_*.py file runs tests', () => {
    const r = spawnSync('python3', ['-m', 'unittest', 'discover', '-v', '-s', DIR, '-p', 'test_*.py'], {
      cwd: DIR, encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      timeout: 110_000, killSignal: 'SIGKILL',
    });
    expect(r.error, 'python3 did not start, or timed out').toBeUndefined();
    const out = `${r.stdout}\n${r.stderr}`;
    expect(r.status, out.slice(-4000)).toBe(0);
    // Python < 3.12 exits 0 when discovery finds nothing, so the count is checked too.
    expect(Number(/^Ran (\d+) tests? /m.exec(r.stderr)?.[1] ?? 0)).toBeGreaterThan(0);
    expect(MODULES.length).toBeGreaterThan(0);
    for (const m of MODULES) expect(out, `${m}.py ran no tests`).toContain(`(${m}.`);
  }, 120_000);
});
