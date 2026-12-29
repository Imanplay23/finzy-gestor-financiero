import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideFirebaseApp } from '@angular/fire/app';
import { provideFirestore, initializeFirestore, enableMultiTabIndexedDbPersistence } from '@angular/fire/firestore';
import { provideAuth, getAuth } from '@angular/fire/auth';
import { provideFunctions, getFunctions } from '@angular/fire/functions';
import { provideHttpClient } from '@angular/common/http';
import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { environment } from './environments/environment';

const firebaseApp = initializeApp(environment.firebase);

// App Check web queda activo en navegador. Android arranca sin esperar un
// proveedor App Check nativo.
if (!Capacitor.isNativePlatform() && environment.production && environment.appCheckRecaptchaEnterpriseSiteKey) {
  initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(environment.appCheckRecaptchaEnterpriseSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
} else if (!Capacitor.isNativePlatform() && !environment.production) {
  (globalThis as typeof globalThis & { FIREBASE_APPCHECK_DEBUG_TOKEN?: boolean })
    .FIREBASE_APPCHECK_DEBUG_TOKEN = true;
  initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider('local-debug-provider'),
    isTokenAutoRefreshEnabled: true,
  });
}

void bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(),
    provideFirebaseApp(() => firebaseApp),
    provideAuth(() => getAuth()),
    provideFunctions(() => getFunctions(firebaseApp, 'us-central1')),
    provideFirestore(() => {
      const firestore = initializeFirestore(firebaseApp, {
        ignoreUndefinedProperties: true,
      });
      enableMultiTabIndexedDbPersistence(firestore).catch((e) => {
        console.warn('No se pudo habilitar la persistencia local de Firestore; los cambios offline podrían no sobrevivir al cierre de la app:', e);
      });
      return firestore;
    }),
  ],
}).catch((error) => {
  console.error('No se pudo iniciar Finzy:', error);
});
