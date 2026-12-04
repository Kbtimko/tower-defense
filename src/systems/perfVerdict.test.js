import { perfVerdict } from './perfVerdict.js';
import { PERF_BUDGET } from '../data/perfBudget.js';
const phone = PERF_BUDGET.runs.find(r => r.id === 'phone');
it('passes at the limits', () => expect(perfVerdict({ frames: 360, fps: 30, p95: 34 }, phone)).toEqual([]));
it('fails on fps, on p95, and on no frames, naming value and limit', () => {
  expect(perfVerdict({ frames: 300, fps: 25.8, p95: 33 }, phone)[0]).toMatch(/25\.8.*30/);
  expect(perfVerdict({ frames: 400, fps: 33, p95: 50 }, phone)[0]).toMatch(/50.*34/);
  expect(perfVerdict({ frames: 0, fps: 0, p95: 0 }, phone).length).toBeGreaterThan(0);
});
it('budget matches the spec', () => expect(PERF_BUDGET.runs.map(r => [r.device, r.cpuThrottle, r.minFps, r.maxP95Ms]))
  .toEqual([['desktop1440x2', 1, 57, 20], ['iphone', 4, 30, 34]]));

import { perfExitCode, unmeasurableReason, dirtyPaths, treeLabel } from './perfVerdict.js';
const ok = { load: 2, renderer: 'ANGLE (Apple, Apple M4)', gameRendererType: 2, failures: [] };
describe('perfExitCode: 0 pass, 1 a verdict failed, 2 the machine cannot give meaningful numbers', () => {
  it('passes when every run is clean', () => expect(perfExitCode([ok, ok], 6)).toBe(0));
  it('a failed verdict is 1', () => expect(perfExitCode([ok, { ...ok, failures: ['fps 20'] }], 6)).toBe(1));
  it('an infrastructure error in any run is 2, even beside a verdict failure', () => {
    expect(perfExitCode([ok, { ...ok, error: 'timeout' }], 6)).toBe(2);
    expect(perfExitCode([{ ...ok, failures: ['fps 20'] }, { error: 'timeout', load: 1 }], 6)).toBe(2);
  });
  it('load at or over the limit at ANY run start is 2', () => {
    expect(perfExitCode([ok, { ...ok, load: 6 }], 6)).toBe(2);
    expect(perfExitCode([{ ...ok, load: 5.99 }], 6)).toBe(0);
  });
  it('an unmeasurable renderer is 2', () => expect(perfExitCode([{ ...ok, unmeasurable: 'x' }], 6)).toBe(2));
  it('no results at all is 2', () => expect(perfExitCode([], 6)).toBe(2));
});
describe('unmeasurableReason', () => {
  it('accepts a hardware renderer on the game WebGL path', () => expect(unmeasurableReason(ok.renderer, 2)).toBeNull());
  it('rejects SwiftShader, n/a, and empty renderers', () => {
    expect(unmeasurableReason('ANGLE (Google, Vulkan, SwiftShader)', 2)).toMatch(/software/i);
    expect(unmeasurableReason('n/a', 2)).toMatch(/WebGL/);
    expect(unmeasurableReason('', 2)).toMatch(/WebGL/);
  });
  it('rejects a game that fell back to Canvas (type 1) or has no renderer', () => {
    expect(unmeasurableReason(ok.renderer, 1)).toMatch(/Canvas/);
    expect(unmeasurableReason(ok.renderer, undefined)).toMatch(/Canvas|renderer/);
  });
});
describe('dirtyPaths: what `git status --porcelain` says is uncommitted', () => {
  it('is empty for a clean tree', () => {
    expect(dirtyPaths('')).toEqual([]);
    expect(dirtyPaths('\n   \n')).toEqual([]);
  });
  it('lists modified, deleted, staged and untracked paths, whole', () =>
    expect(dirtyPaths(' M src/a.js\n D .claude/x\nA  index.html\n?? new.js\n')).toEqual(['src/a.js', '.claude/x', 'index.html', 'new.js']));
  it('keeps the new path of a rename', () => expect(dirtyPaths('R  old.js -> src/b.js\n')).toEqual(['src/b.js']));
});
describe('treeLabel', () => {
  it('is the bare sha on a clean tree', () => expect(treeLabel('abc1234', [])).toBe('abc1234'));
  it('counts the paths and names up to three', () => {
    expect(treeLabel('abc1234', ['src/a.js'])).toBe('abc1234 + 1 uncommitted (src/a.js)');
    expect(treeLabel('abc1234', ['a', 'b', 'c'])).toBe('abc1234 + 3 uncommitted (a, b, c)');
    expect(treeLabel('abc1234', ['a', 'b', 'c', 'd'])).toBe('abc1234 + 4 uncommitted (a, b, c, …)');
  });
});
describe('perfExitCode with a gate error', () => {
  it('is 2 whatever the results say', () => {
    expect(perfExitCode([], 6, 'listen EADDRINUSE: address already in use :::4190')).toBe(2);
    expect(perfExitCode([ok, ok], 6, 'browser closed')).toBe(2);
  });
  it('an empty error message still counts', () => expect(perfExitCode([ok, ok], 6, '')).toBe(2));
  it('a null gate error leaves the result alone', () => {
    expect(perfExitCode([ok, ok], 6, null)).toBe(0);
    expect(perfExitCode([ok, { ...ok, failures: ['fps 20'] }], 6, null)).toBe(1);
  });
});

import { gpuBusyPercent, gpuMedian, gpuContentionReason } from './perfVerdict.js';
describe('GPU contention (#90)', () => {
  it('budget: busy at 50%, median of 5 samples 300 ms apart', () =>
    expect(PERF_BUDGET.gpu).toEqual({ maxBusy: 50, samples: 5, gapMs: 300 }));
  it('reads Device Utilization % from ioreg, null when absent', () => {
    const text = '  | |   "PerformanceStatistics" = {"Tiler Utilization %"=7,"Device Utilization %"=23,"Renderer Utilization %"=19}';
    expect(gpuBusyPercent(text)).toBe(23);
    expect(gpuBusyPercent('"Tiler Utilization %"=7')).toBeNull();
    expect(gpuBusyPercent('')).toBeNull();
  });
  it('takes the median of the finite samples, lower middle for an even count', () => {
    expect(gpuMedian([12, 90, 14, 13, 95])).toBe(14);
    expect(gpuMedian([91, 95, 89, 30, 99])).toBe(91);
    expect(gpuMedian([null, 60, null])).toBe(60);
    expect(gpuMedian([10, 20, 60, 70])).toBe(20);
    expect(gpuMedian([null, null])).toBeNull();
    expect(gpuMedian([])).toBeNull();
  });
  it('names contention at or over the limit, and when it was seen', () => {
    expect(gpuContentionReason(91, 50, 'before')).toBe('GPU 91% busy before the run (>= 50%): another process is using the GPU');
    expect(gpuContentionReason(50, 50, 'after')).toBe('GPU 50% busy after the run (>= 50%): another process is using the GPU');
    expect(gpuContentionReason(49, 50, 'before')).toBeNull();
  });
  it('never blocks on an unreadable counter', () => {
    expect(gpuContentionReason(null, 50, 'before')).toBeNull();
  });
  it('a run marked unmeasurable after passing still makes the gate exit 2', () => {
    const passedThenBusy = { load: 2, fps: 60, p95: 16.8, failures: [], unmeasurable: gpuContentionReason(95, 50, 'after') };
    expect(perfExitCode([passedThenBusy], 6)).toBe(2);
  });
});

import { gpuUncheckedWarning } from './perfVerdict.js';
describe('gpuUncheckedWarning', () => {
  it('warns on macOS when no GPU reading came back', () =>
    expect(gpuUncheckedWarning(null, 'darwin')).toBe('GPU busy% unreadable (ioreg): GPU contention is unchecked'));
  it('is silent with a reading, or off macOS', () => {
    expect(gpuUncheckedWarning(0, 'darwin')).toBeNull();
    expect(gpuUncheckedWarning(null, 'linux')).toBeNull();
  });
});
