export function registerBundledCatalog(_kind: string, _items: unknown[]): void {}

export function withRemoteCatalog<T>(_kind: string, bundled: T[]): T[] {
  return bundled;
}
