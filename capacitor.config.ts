import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'finzy.proyecto.final',
  appName: 'Finzy',
  webDir: '685126373464-5e1he28r6a2ig11q75a5d8p7ul1dc16k.apps.googleusercontent.com',
  plugins: {
    FirebaseAuthentication: {
      // El SDK JS (@angular/fire) es la fuente de verdad de la sesión.
      // El plugin nativo solo se usa para obtener la credencial de Google,
      // por lo que no debe autenticar también en la capa nativa.
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
};

export default config;
