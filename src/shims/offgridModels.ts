export type MobileBackend = 'cpu' | 'opencl' | 'htp' | 'metal';
export type FitTier = 'runsWell' | 'tight' | 'wontFit';
export type ResidentType =
  | 'text'
  | 'image'
  | 'vision'
  | 'transcription'
  | 'tts'
  | 'embedding'
  | 'video';

export interface Resident {
  key: string;
  type: ResidentType;
  sizeMB: number;
  pinned?: boolean;
  dirtyMemory?: boolean;
  lastUsedAt?: number;
  canEvict?: () => boolean;
}

export interface FitBudget {
  soft: number;
  hard: number;
}

export const PHONE_FIT_BUDGET: FitBudget = {
  soft: 0.55,
  hard: 0.72,
};

export interface ModelEntry {
  id: string;
  name: string;
  kind: string;
  description?: string;
  files: Array<{ name: string; sizeBytes?: number; role?: string; url: string; sha256?: string }>;
  minRamGb?: number;
  quant?: string;
}

export const CATALOG: ModelEntry[] = [];
export const REASONING_BUDGET_AUTO = -1;
export const MOBILE_MTP_DRAFT_TOKENS = 3;
export const IPHONE_INFERENCE_THREADS = 4;

export const MOBILE_BACKEND_ROWS: Record<
  MobileBackend,
  { batch: number; sessionSave: boolean }
> = {
  cpu: { batch: 512, sessionSave: true },
  opencl: { batch: 256, sessionSave: false },
  htp: { batch: 128, sessionSave: false },
  metal: { batch: 512, sessionSave: true },
};

export function androidInferenceThreads(values: number[]): number {
  const valid = values.filter(v => Number.isFinite(v) && v > 0);
  if (valid.length === 0) return 0;
  const max = Math.max(...valid);
  const perfCount = valid.filter(v => v >= max * 0.75).length;
  return Math.max(2, Math.min(4, perfCount));
}

export function mobileUseMmap(
  _platform: 'android' | 'ios',
  _fileType: number | null,
  totalRamGb?: number,
): boolean {
  if (totalRamGb !== undefined && totalRamGb <= 6.5) return true;
  return true;
}

export function stateCacheBudgetMb(freeRamMb: number): number {
  if (freeRamMb <= 1200) return 64;
  if (freeRamMb <= 2500) return 128;
  return 256;
}

export function thinkingBudgetPayload(
  _supportsNativeOrBudget: boolean | number,
  budget: number = REASONING_BUDGET_AUTO,
): Record<string, unknown> {
  if (budget === 0) return { enable_thinking: false };
  if (budget === REASONING_BUDGET_AUTO) return { enable_thinking: true };
  return { enable_thinking: true, reasoning_budget: budget };
}

export function splitGgufPartNames(filePath: string): string[] {
  const m = /^(.*)-(\d{5})-of-(\d{5})\.gguf$/i.exec(filePath);
  if (!m) return [filePath];
  const [, prefix, , totalStr] = m;
  const total = Number.parseInt(totalStr, 10);
  if (!Number.isFinite(total) || total <= 1 || total > 64) return [filePath];
  return Array.from({ length: total }, (_, idx) => {
    const part = String(idx + 1).padStart(5, '0');
    return `${prefix}-${part}-of-${totalStr}.gguf`;
  });
}

export function isDraftModelFile(name: string): boolean {
  return /draft/i.test(name);
}

export function isImatrixFile(name: string): boolean {
  return /imatrix/i.test(name);
}

export function isMtpHeadFile(name: string): boolean {
  return /mtp[-_]?head/i.test(name);
}

export function isLoadableOnDevice(
  _sizeGbOrEntry?: unknown,
  _ramGb?: number,
  _budget?: FitBudget,
): boolean {
  return true;
}

export function isTranscriptionEngineAvailableOn(
  _entryOrKind: ModelEntry | string,
  _platform?: string,
): boolean {
  return false;
}

export function transcriptionEngineOf(_entry: ModelEntry): string {
  return 'whisper';
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  return `${Math.round(mb)} MB`;
}

export function phoneLoaderShare(
  totalRamGB: number,
  platform: 'android' | 'ios' = 'android',
): number {
  if (totalRamGB <= 4) return 0.5;
  if (totalRamGB <= 8) return 0.6;
  return platform === 'ios' ? 0.78 : 0.7;
}

export function phoneFitBudget(
  platform: 'android' | 'ios' = 'android',
  ramGB?: number,
): FitBudget {
  const share = ramGB ? phoneLoaderShare(ramGB, platform) : PHONE_FIT_BUDGET.soft;
  return { soft: share, hard: Math.min(0.85, share + 0.12) };
}

export function fitTier(
  sizeGb: number,
  ramGb: number,
  budget: FitBudget = PHONE_FIT_BUDGET,
): FitTier {
  if (sizeGb <= ramGb * budget.soft) return 'runsWell';
  if (sizeGb <= ramGb * budget.hard) return 'tight';
  return 'wontFit';
}

export function admissionBudgetMB(opts: {
  physicalCapMB: number;
  floorMB: number;
  dirtyPressure: boolean;
  residentMB: number;
  availableMB: number;
  headroomMB: number;
}): number {
  if (!opts.dirtyPressure) return opts.physicalCapMB;
  const freeCap = Math.max(opts.floorMB, opts.availableMB + opts.residentMB - opts.headroomMB);
  return Math.min(opts.physicalCapMB, freeCap);
}

export function dirtyHeadroomMB(
  totalBudgetMB: number,
  _policy?: string,
  _platform?: string,
): number {
  return Math.round(totalBudgetMB * 0.12);
}

export function hasDirtyPressure(
  residents: Array<Pick<Resident, 'dirtyMemory' | 'sizeMB'>>,
  incoming?: Pick<Resident, 'dirtyMemory'>,
): boolean {
  return !!incoming?.dirtyMemory || residents.some(r => !!r.dirtyMemory);
}

export function exceedsDirtyCeiling(
  residents: Array<Pick<Resident, 'key' | 'dirtyMemory' | 'sizeMB'>>,
  incoming: Pick<Resident, 'key' | 'dirtyMemory' | 'sizeMB'>,
  plan: { evict: Array<Pick<Resident, 'key'>> },
  ceilingMB: number,
): boolean {
  if (!incoming.dirtyMemory) return false;
  const evicted = new Set(plan.evict.map(e => e.key));
  const remainingDirty = residents
    .filter(r => r.dirtyMemory && r.key !== incoming.key && !evicted.has(r.key))
    .reduce((s, r) => s + r.sizeMB, 0);
  return remainingDirty + incoming.sizeMB > ceilingMB;
}

export function fitsWithoutEviction(
  residents: Array<Pick<Resident, 'key' | 'sizeMB'>>,
  spec: { key: string; sizeMB: number },
  budgetMB: number,
): boolean {
  const used = residents
    .filter(r => r.key !== spec.key)
    .reduce((s, r) => s + r.sizeMB, 0);
  return used + spec.sizeMB <= budgetMB;
}

export function planEviction<T extends Pick<Resident, 'key' | 'sizeMB' | 'pinned'>>(
  residents: T[],
  spec: { key: string; sizeMB: number },
  budgetMB: number,
  opts?: { singleModel?: boolean },
): { fits: boolean; evict: T[] } {
  const others = residents.filter(r => r.key !== spec.key);
  if (opts?.singleModel) {
    const evict = others.filter(r => !r.pinned);
    return { fits: spec.sizeMB <= budgetMB, evict };
  }
  let used = others.reduce((s, r) => s + r.sizeMB, 0);
  if (used + spec.sizeMB <= budgetMB) return { fits: true, evict: [] };
  const evict: T[] = [];
  for (const r of others) {
    if (r.pinned) continue;
    evict.push(r);
    used -= r.sizeMB;
    if (used + spec.sizeMB <= budgetMB) {
      return { fits: true, evict };
    }
  }
  return { fits: spec.sizeMB <= budgetMB, evict };
}

export function memoryWarningVictims<
  T extends Pick<Resident, 'key' | 'sizeMB' | 'pinned'>,
>(residents: T[]): T[] {
  return residents.filter(r => !r.pinned);
}

export function freesIdleSpeechForGeneration(
  _residentsOrRamMb: Array<Pick<Resident, 'key' | 'type' | 'sizeMB' | 'pinned'>> | number,
  _incomingType?: ResidentType,
): boolean {
  return false;
}

export interface MtpHeadFile {
  name: string;
  url: string;
  sizeBytes: number;
}

export function mtpHeadForPrimaryFile(_fileName: string): MtpHeadFile | null {
  return null;
}

export interface MobileWhisperCatalogModel {
  id: string;
  name: string;
  size: number;
  lang: 'en' | 'multi';
  url: string;
  description: string;
}

export interface MobileTextCatalogModel {
  id: string;
  name: string;
  params: number;
  description: string;
  minRam: number;
  maxRam?: number;
  type: 'text' | 'vision';
  org: string;
}
