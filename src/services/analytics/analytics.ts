// LocalLab has zero analytics and zero telemetry.
export function featureUsed(..._args: unknown[]): void {}
export function generationStarted(
  ..._args: unknown[]
): (outcome?: string, meta?: unknown) => void {
  return () => {};
}
export function trackScreen(..._args: unknown[]): void {}
export function downloadStarted(..._args: unknown[]): void {}
export function downloadEnded(..._args: unknown[]): void {}
export function downloadDropped(..._args: unknown[]): void {}
export function startAnalytics(): () => void {
  return () => {};
}
