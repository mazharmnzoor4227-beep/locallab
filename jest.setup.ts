jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-device-info', () => ({
  getTotalMemory: jest.fn(async () => 6 * 1024 * 1024 * 1024),
  getUsedMemory: jest.fn(async () => 2 * 1024 * 1024 * 1024),
  getModel: jest.fn(() => 'Pixel'),
  getSystemName: jest.fn(() => 'Android'),
  getSystemVersion: jest.fn(() => '15'),
  isEmulator: jest.fn(async () => false),
}));

jest.mock('@dr.pogodin/react-native-fs', () => ({
  DocumentDirectoryPath: '/mock/docs',
  CachesDirectoryPath: '/mock/cache',
  exists: jest.fn(async () => false),
  mkdir: jest.fn(async () => {}),
  writeFile: jest.fn(async () => {}),
  unlink: jest.fn(async () => {}),
  readDir: jest.fn(async () => []),
}));

jest.mock('react-native-keychain', () => ({
  setGenericPassword: jest.fn(async () => ({ service: 's', storage: 'Keystore' })),
  getGenericPassword: jest.fn(async () => false),
  resetGenericPassword: jest.fn(async () => true),
}));

jest.mock('onnxruntime-react-native', () => ({
  InferenceSession: { create: jest.fn() },
  Tensor: jest.fn(),
}));
