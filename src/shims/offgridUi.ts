export interface ProgressRateSample {
  bytes: number;
  atMs: number;
}

export function sampleProgressRate(
  prev: ProgressRateSample | undefined,
  opts: { currentBytes: number; sampledAtMs: number },
): { sample: ProgressRateSample; bytesPerSecond?: number } {
  const { currentBytes, sampledAtMs } = opts;
  const nextSample: ProgressRateSample = { bytes: currentBytes, atMs: sampledAtMs };
  if (!prev || sampledAtMs <= prev.atMs || currentBytes < prev.bytes) {
    return { sample: nextSample };
  }
  const dtSec = (sampledAtMs - prev.atMs) / 1000;
  if (dtSec < 0.2) {
    return { sample: prev };
  }
  return {
    sample: nextSample,
    bytesPerSecond: (currentBytes - prev.bytes) / dtSec,
  };
}
