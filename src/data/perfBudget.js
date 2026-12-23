// The performance gate's limits (roadmap 6.1). Measured on the real GPU, busiest
// wave of each map; the phone run throttles the CPU 4x to stand in for a mid-range phone.
export const PERF_BUDGET = {
  maxLoad: 6, warmupSimMs: 3000, sampleMs: 12000,
  // Idle reads 12-32% GPU busy and a foreign GPU job reads 89-100%, so 50% splits them cleanly.
  gpu: { maxBusy: 50, samples: 5, gapMs: 300 },
  runs: [
    { id: 'desktop', device: 'desktop1440x2', cpuThrottle: 1, minFps: 57, maxP95Ms: 20 },
    { id: 'phone',   device: 'iphone',        cpuThrottle: 4, minFps: 30, maxP95Ms: 34 },
  ],
};
