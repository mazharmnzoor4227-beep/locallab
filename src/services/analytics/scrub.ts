export function fileName(path?: string | null): string {
  return path ? path.split('/').pop() ?? '' : '';
}
