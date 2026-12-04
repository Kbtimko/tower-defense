// Pure pass/fail for one perf run: [] means pass. Messages name the measured value and the limit.
export function perfVerdict(stats, run) {
  if (!stats.frames) return ['no frames recorded in the sample window'];
  const out = [];
  if (stats.fps < run.minFps) out.push(`fps ${stats.fps} under the ${run.minFps} minimum`);
  if (stats.p95 > run.maxP95Ms) out.push(`p95 ${stats.p95}ms over the ${run.maxP95Ms}ms limit`);
  return out;
}

// Exit code for the whole gate. 2 (the machine can't give meaningful numbers) outranks 1
// (a verdict failed): a failing number measured on a loaded host or a crashed run proves nothing.
// A gate error (build, preview or browser launch failed) is 2 too.
export function perfExitCode(results, maxLoad, gateError = null) {
  if (gateError != null) return 2;
  if (!results.length) return 2;
  if (results.some(r => r.error || r.unmeasurable || r.load >= maxLoad)) return 2;
  return results.some(r => r.failures?.length) ? 1 : 0;
}

// Why a run's numbers can't be trusted, or null. `renderer` is the GPU string from a probe
// canvas; `gameRendererType` is the game's own Phaser renderer type (WEBGL = 2, CANVAS = 1),
// because a Canvas fallback would be timed as if it were the shipped WebGL path.
export function unmeasurableReason(renderer, gameRendererType) {
  if (/SwiftShader/i.test(renderer)) return `software GL (${renderer})`;
  if (!renderer || renderer === 'n/a') return 'no WebGL renderer info (no hardware GL)';
  if (gameRendererType !== 2) return `the game is not on WebGL (renderer type ${gameRendererType}; Canvas fallback)`;
  return null;
}

// `git status --porcelain` lines are "XY path" (or "XY old -> new" for a rename). X or Y
// can be a space, so the status is sliced off by position, never trimmed. Untracked files
// count: the gate builds the working tree, so a new imported file is part of what it measured.
export function dirtyPaths(porcelain) {
  return porcelain.split('\n').filter(line => line.trim())
    .map(line => line.slice(3))
    .map(p => (p.includes(' -> ') ? p.split(' -> ').pop() : p));
}

// The commit the numbers belong to, plus what wasn't committed when they were taken.
export function treeLabel(sha, dirty) {
  if (!dirty.length) return sha;
  const named = dirty.slice(0, 3).join(', ') + (dirty.length > 3 ? ', …' : '');
  return `${sha} + ${dirty.length} uncommitted (${named})`;
}

// Device Utilization % from `ioreg -r -c IOAccelerator` output, or null when the counter is
// absent. Parsed by name, not position: ioreg's key order is not a contract.
export function gpuBusyPercent(ioregText) {
  const m = /"Device Utilization %"=(\d+(?:\.\d+)?)/.exec(ioregText);
  return m ? Number(m[1]) : null;
}

// Median of the readings that exist. Even counts take the lower middle, so one sample is
// never averaged into a value no read actually returned. Nulls are unreadings, not zeros.
export function gpuMedian(samples) {
  const finite = samples.filter(s => Number.isFinite(s)).sort((a, b) => a - b);
  if (!finite.length) return null;
  return finite[Math.floor((finite.length - 1) / 2)];
}

// Why a GPU reading blocks the run, or null. A null median is an unreadable counter, which
// must not block a machine that has no such counter. `when` says which side of the run saw it.
export function gpuContentionReason(median, maxBusy, when) {
  if (median == null || median < maxBusy) return null;
  return `GPU ${median}% busy ${when} the run (>= ${maxBusy}%): another process is using the GPU`;
}

// An unreadable counter must not block, but on macOS it means the contention check has silently
// stopped working, so the gate says so once.
export function gpuUncheckedWarning(median, platform) {
  if (median == null && platform === 'darwin') return 'GPU busy% unreadable (ioreg): GPU contention is unchecked';
  return null;
}
