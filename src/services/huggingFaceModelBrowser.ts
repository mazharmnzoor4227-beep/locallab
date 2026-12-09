export async function resolveSDImagePack(_modelId: string, modelPath: string) {
  return {
    clipPath: undefined,
    vaePath: undefined,
    extraModelPath: modelPath,
  };
}

export function getSDImagePackFiles(
  _files?: string[],
): Array<{ path: string }> | null {
  return null;
}

export function isSDImageWeight(_name: string): boolean {
  return false;
}

export async function validateSDCheckpointFile(_path: string): Promise<boolean> {
  return true;
}
