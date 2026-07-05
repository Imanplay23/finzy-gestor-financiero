import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'finzy.proyecto.final',
  appName: 'Finzy',
  webDir: 'www',
  plugins: {
    GoogleAuth: {
      scopes: ['profile', 'email'],
      // Web Client ID from Firebase Console → Authentication → Sign-in method → Google → Web SDK configuration
      serverClientId: '685126373464-5e1he28r6a2ig11q75a5d8p7ul1dc16k.apps.googleusercontent.com',
      forceCodeForRefreshToken: true,
    },
  },
};

export default config;
