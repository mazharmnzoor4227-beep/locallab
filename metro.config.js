const path = require('node:path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const config = {
  resolver: {
    extraNodeModules: {
      'react-native-fs': path.resolve(__dirname, 'src/shims/react-native-fs.ts'),
      '@offgrid/models': path.resolve(__dirname, 'src/shims/offgridModels.ts'),
      '@offgrid/speech': path.resolve(__dirname, 'src/shims/offgridSpeech.ts'),
      '@offgrid/sync': path.resolve(__dirname, 'src/shims/offgridSync.ts'),
      '@offgrid/ui': path.resolve(__dirname, 'src/shims/offgridUi.ts'),
    },
  },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
