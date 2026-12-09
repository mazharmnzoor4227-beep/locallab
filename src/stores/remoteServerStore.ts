export const useRemoteServerStore = {
  getState: () => ({
    servers: [] as any[],
    activeServerId: null as string | null,
    selectedModels: {} as Record<string, string>,
    getActiveServer: () => null,
    getActiveRemoteMediaServer: (_kind?: string) => null as any,
  }),
};
