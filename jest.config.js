module.exports = {
  preset: 'react-native',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    '^@offgrid/models$': '<rootDir>/src/shims/offgridModels.ts',
    '^@offgrid/speech$': '<rootDir>/src/shims/offgridSpeech.ts',
    '^@offgrid/sync$': '<rootDir>/src/shims/offgridSync.ts',
    '^@offgrid/ui$': '<rootDir>/src/shims/offgridUi.ts',
    '^react-native-fs$': '<rootDir>/src/shims/react-native-fs.ts',
  },
  transformIgnorePatterns: [
    'node_modules/(?!(react-native|@react-native|@react-navigation|react-native-reanimated|react-native-worklets|react-native-gesture-handler|react-native-safe-area-context|react-native-screens|react-native-svg|@react-native-async-storage|react-native-device-info)/)',
  ],
};
