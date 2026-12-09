export interface RemoteServer {
  id: string;
  name: string;
  url: string;
}
export interface RemoteModel {
  id: string;
  name: string;
}
export interface ServerTestResult {
  ok: boolean;
  error?: string;
}
export type RemoteMediaModelIds = Record<string, string>;
export type RemoteModelCategory = 'text' | 'image' | 'vision' | 'audio';
export interface RemoteModelOption {
  id: string;
  label: string;
}
export interface RemoteModelCatalog {
  models: RemoteModel[];
}
export const remoteServerCapabilities = {
  supportsVision: () => false,
  supportsTools: () => false,
};
