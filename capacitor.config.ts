import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'finzy.proyecto.final',
  appName: 'Finzy',
  webDir: 'www',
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
