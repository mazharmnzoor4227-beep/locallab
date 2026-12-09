import DeviceInfo from 'react-native-device-info';
import type { RamTier } from '../types';

/**
 * Map real kernel-reported MemTotal (e.g. a "4 GB" phone reports ~3.6–4.0 GB,
 * "6 GB" reports ~5.4–6.0 GB, "8 GB" reports ~7.4–8.0 GB) to our 2/4/6/8 GB tiers.
 */
export function ramBytesToTier(totalBytes: number): RamTier {
  const gb = totalBytes / (1024 * 1024 * 1024);
  if (gb < 3.0) return 2;
  if (gb < 5.0) return 4;
  if (gb < 7.0) return 6;
  return 8;
}

export async function detectDeviceRam(): Promise<{
  rawGb: number;
  tier: RamTier;
}> {
  try {
    const total = await DeviceInfo.getTotalMemory();
    const rawGb = total / (1024 * 1024 * 1024);
    return { rawGb, tier: ramBytesToTier(total) };
  } catch {
    return { rawGb: 4, tier: 4 };
  }
}

export function formatMbOrGb(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return '0 MB';
  const mb = sizeBytes / (1024 * 1024);
  if (mb >= 1024) {
    return `${(mb / 1024).toFixed(1)} GB`;
  }
  return `${Math.round(mb)} MB`;
}
