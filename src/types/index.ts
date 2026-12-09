export * from './ogam';

export type RamTier = 2 | 4 | 6 | 8;

export type ModelCategory = 'chat' | 'coding' | 'image' | 'vision' | 'voice';

export type CatalogModelEngine =
  | 'llama'
  | 'llama-vision'
  | 'localdream-mnn'
  | 'localdream-qnn'
  | 'onnx-rmbg'
  | 'onnx-u2netp'
  | 'onnx-esrgan'
  | 'whisper'
  | 'piper';

export interface ModelFileSpec {
  name: string;
  url: string;
  sizeBytes: number;
  sha256?: string;
  role: 'primary' | 'mmproj' | 'config';
}

export interface CatalogModel {
  id: string;
  name: string;
  category: ModelCategory;
  engine: CatalogModelEngine;
  sizeMb: number;
  ramGbNeeded: number;
  minTier: RamTier;
  description: string;
  whyThisModel: string;
  quantization?: string;
  licence: string;
  recommendedForTiers?: RamTier[];
  warningNote?: string;
  files: ModelFileSpec[];
  examplePrompts?: string[];
}

export type DownloadPhase =
  | 'idle'
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'verifying'
  | 'extracting'
  | 'completed'
  | 'failed';

export interface ModelDownloadState {
  modelId: string;
  downloadId?: string;
  phase: DownloadPhase;
  bytesDownloaded: number;
  totalBytes: number;
  progress: number;
  error?: string;
}

export interface InstalledModelRecord {
  modelId: string;
  primaryPath: string;
  auxPath?: string;
  dirPath: string;
  sizeBytes: number;
  installedAt: number;
}

export interface ChatAttachment {
  id: string;
  uri: string;
  path: string;
  mimeType: string;
  width?: number;
  height?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  reasoning?: string;
  attachments?: ChatAttachment[];
  createdAt: number;
  tokensPerSecond?: number;
  error?: string;
}

export interface ChatSession {
  id: string;
  modelId: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  isVision?: boolean;
}

export type ImageToolTab = 'generate' | 'rmbg' | 'upscale';

export interface StudioResultItem {
  id: string;
  tool: ImageToolTab;
  path: string;
  transparentPath?: string;
  whiteBgPath?: string;
  prompt?: string;
  width: number;
  height: number;
  createdAt: number;
  durationMs?: number;
}

export type VoiceProviderId =
  | 'local'
  | 'gemini'
  | 'openai'
  | 'grok'
  | 'openrouter'
  | 'groq'
  | 'ollama';

export interface ProviderConfig {
  id: VoiceProviderId;
  label: string;
  model: string;
  baseUrl?: string;
  supportsRealtimeLiveCall: boolean;
  realtimeEndpointNote: string;
}

export interface InferenceSettings {
  temperature: number;
  maxTokens: number;
  contextLength: number;
  threads: number; // 0 = auto
}

export type FontSizeOption = 'small' | 'medium' | 'large';
export type ThemeMode = 'dark' | 'light';
