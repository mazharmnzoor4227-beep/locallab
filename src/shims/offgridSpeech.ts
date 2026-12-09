export type VoiceTurnMode = 'manual' | 'auto' | 'handsfree';

export interface LiveTranscript {
  settled: string;
  pending: string;
}

export const EMPTY_LIVE_TRANSCRIPT: LiveTranscript = {
  settled: '',
  pending: '',
};

export function fromRealtimeSlices(
  slices: Map<number, string> | string,
  pending = '',
): LiveTranscript {
  if (typeof slices === 'string') {
    return { settled: slices.trim(), pending: pending.trim() };
  }
  const keys = [...slices.keys()].sort((a, b) => a - b);
  if (keys.length === 0) return EMPTY_LIVE_TRANSCRIPT;
  const last = keys[keys.length - 1];
  const settled = keys
    .slice(0, -1)
    .map(k => (slices.get(k) ?? '').trim())
    .filter(Boolean)
    .join(' ');
  return { settled, pending: (slices.get(last) ?? '').trim() };
}

export function liveTranscriptText(t: LiveTranscript): string {
  return [t.settled, t.pending].filter(Boolean).join(' ').trim();
}

export const WAV_HEADER_BYTES = 44;
export const WAV_HEADER_SCAN_BYTES = 256;

export interface WavTrimPlan {
  header: Uint8Array;
  copyFrom: number;
  copyBytes: number;
  droppedSeconds: number;
}

export function planWavTrim(
  _head: Uint8Array,
  _dropFrontSeconds: number,
  _fileBytes: number,
  _dropTailSeconds = 0,
): WavTrimPlan | null {
  return null;
}

export function transcriptionLanguages(_engine?: string, _modelId?: string) {
  return [
    { code: 'auto', label: 'Auto-detect' },
    { code: 'en', label: 'English' },
    { code: 'hi', label: 'Hindi' },
    { code: 'ur', label: 'Urdu' },
  ];
}
