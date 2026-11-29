const config = {
  appId: 'com.wastelandzero.game',
  appName: 'Wasteland Zero',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    cleartext: true,
  },
  android: {
    allowMixedContent: true,
    backgroundColor: '#0b0d0e',
  },
  ios: {
    contentInset: 'always',
    backgroundColor: '#0b0d0e',
  },
};

export default config;
