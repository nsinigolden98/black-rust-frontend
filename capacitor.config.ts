import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'com.blueseamobile.black',
  appName: 'BLACK',
  webDir: 'dist',
  android: { allowMixedContent: false, captureInput: true, backgroundColor: '#080b12' },
  plugins: {
    StatusBar: { overlaysWebView: false, backgroundColor: '#080b12', style: 'LIGHT' },
    SplashScreen: { launchShowDuration: 900, launchAutoHide: true, backgroundColor: '#080b12', androidScaleType: 'CENTER_CROP' },
    PushNotifications: { presentationOptions: ['badge', 'sound', 'alert', 'banner', 'list'] }
  }
};
export default config;
