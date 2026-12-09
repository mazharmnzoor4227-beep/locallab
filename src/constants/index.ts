export const MODEL_RECOMMENDATIONS = {
  memoryToParams: [
    { minRam: 2, maxRam: 4, quantization: 'Q4_K_M' },
    { minRam: 4, maxRam: 6, quantization: 'Q4_K_M' },
    { minRam: 6, maxRam: 8, quantization: 'Q4_K_M' },
    { minRam: 8, maxRam: Infinity, quantization: 'Q4_K_M' },
  ],
};

export const RECOMMENDED_MODELS = [
  {
    id: 'LiquidAI/LFM3-1.7B-GGUF',
    name: 'LFM3 1.7B',
    params: 1.73,
    description: 'Fast, low-RAM general chat',
    minRam: 4,
    type: 'text' as const,
    org: 'LiquidAI',
  },
];

export const APP_CONFIG = {
  modelStorageDir: 'models',
  whisperStorageDir: 'whisper-models',
  maxConcurrentDownloads: 2,
  defaultSystemPrompt: `You are LocalLab, a helpful AI assistant running locally on the user's phone. Answer in the language the user writes in (English, Hindi, Urdu, or any other language). Be accurate, concise, and honest about limitations.`,
  streamingEnabled: true,
  maxContextLength: 4096,
};
