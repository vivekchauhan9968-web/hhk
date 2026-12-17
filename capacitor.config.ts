const config = {
  appId: 'app.reelpulse.mobile',
  appName: 'ReelPulse',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  android: {
    backgroundColor: '#09090b',
    allowMixedContent: false,
  },
  ios: {
    backgroundColor: '#09090b',
    contentInset: 'automatic',
  },
};

export default config;
