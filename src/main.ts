import { bootstrapApplication } from '@angular/platform-browser';
import { RouteReuseStrategy, provideRouter, withPreloading, PreloadAllModules } from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular/standalone';
import { provideFirebaseApp, initializeApp, getApp } from '@angular/fire/app';
import { provideFirestore, initializeFirestore, enableIndexedDbPersistence } from '@angular/fire/firestore';
import { provideAuth, getAuth } from '@angular/fire/auth';
import { provideHttpClient } from '@angular/common/http';

import { routes } from './app/app.routes';
import { AppComponent } from './app/app.component';
import { environment } from './environments/environment';

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(),
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    provideAuth(() => getAuth()),
    provideFirestore(() => {
      // ignoreUndefinedProperties evita que Firestore lance
      // "Unsupported field value: undefined" cuando se guardan campos
      // opcionales sin valor (nota, divisaOrigen, divisaDestino, etc.),
      // que era la causa de que varios traspasos y otros registros
      // fallaran silenciosamente al guardar.
      const firestore = initializeFirestore(getApp(), {
        ignoreUndefinedProperties: true,
      });
      enableIndexedDbPersistence(firestore).catch((e) => {
        // Si esto falla (ej. la app abierta en otra pestaña, o el navegador
        // no soporta IndexedDB), la app sigue funcionando pero SIN caché
        // offline — se deja este log para que no pase inadvertido.
        console.warn('No se pudo habilitar la persistencia offline de Firestore:', e);
      });
      return firestore;
    }),
  ],
});
