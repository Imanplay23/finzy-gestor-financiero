import { Injectable, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  Auth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithCredential,
  linkWithPopup,
  linkWithCredential,
  signInAnonymously,
  signOut,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  onAuthStateChanged,
  User,
} from '@angular/fire/auth';
import {
  Firestore,
  doc,
  setDoc,
  getDoc,
  getDocFromCache,
  getDocsFromServer,
  collection,
  writeBatch,
  deleteDoc,
  updateDoc,
} from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { Usuario, Divisa, TipoPeriodo } from '../models';
import { GuestStorageService } from './guest-storage.service';
import { MigrationService } from './migration.service';
import { FirebaseAuthentication } from '@capgo/capacitor-firebase-authentication';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private router = inject(Router);
  private guestStorage = inject(GuestStorageService);
  private migrationService = inject(MigrationService);
  private uidCuentaNueva: string | null = null;

  readonly usuario = signal<Usuario | null>(null);
  readonly cargando = signal(true);
  readonly displayName = signal<string>('Usuario');
  readonly email = signal<string>('');
  readonly esInvitado = signal(false);
  readonly datosInvitadoConservados = signal(false);

  private _uid: string | null = null;

  get uid(): string | null {
    return this._uid;
  }

  constructor() {
    onAuthStateChanged(this.auth, async (firebaseUser) => {
      try {
        const esNuevo = await this.procesarUsuario(firebaseUser);
        this.uidCuentaNueva = firebaseUser && esNuevo ? firebaseUser.uid : null;
      } catch (error) {
        console.error('No se pudo cargar la sesión del usuario:', error);
        this.cargando.set(false);
      }
    });
  }

  /**
   * Aplica el estado de sesión (perfil, migración de invitado, señales) para
   * un `firebaseUser` dado. Es el cuerpo del listener de `onAuthStateChanged`,
   * pero también se llama a mano desde `vincularConGoogle()`: un
   * `linkWithCredential`/`linkWithPopup` exitoso NO dispara
   * `onAuthStateChanged` (el uid no cambia, solo se agrega el proveedor de
   * Google), así que sin esta llamada explícita la migración de datos de
   * invitado nunca se ejecutaba al vincular una cuenta de Google nueva — la
   * app se quedaba "en modo invitado" indefinidamente.
   */
  private async procesarUsuario(firebaseUser: User | null): Promise<boolean> {
    if (firebaseUser) {
      if (!this.guestStorage.hasData()) this.datosInvitadoConservados.set(false);
      this._uid = firebaseUser.uid;
      const esAnon = firebaseUser.isAnonymous;
      if (esAnon) this.datosInvitadoConservados.set(false);

      const { usuario, esNuevo } = await this.cargarOCrearUsuario(firebaseUser);
      console.log('[procesarUsuario] uid=', firebaseUser.uid, 'esAnon=', esAnon, 'esNuevo=', esNuevo, 'hasData=', this.guestStorage.hasData());

      if (!esAnon && this.guestStorage.hasData()) {
        // Solo migramos los datos locales de invitado cuando la cuenta de
        // Google es realmente nueva en la app. Si el usuario vincula (o
        // inicia sesión con) una cuenta de Google que YA tenía sus propios
        // datos, mezclar la "Cuenta Principal" que se crea automáticamente
        // al entrar como invitado (y el resto de datos de invitado)
        // duplicaría/ensuciaría los datos reales ya existentes — se
        // descartan en su lugar.
        if (esNuevo) {
          try {
            await this.migrationService.migrate(firebaseUser.uid);
            this.guestStorage.clear();
            this.datosInvitadoConservados.set(false);
          } catch (e) {
            console.error('Error al migrar datos de invitado:', e);
            this.datosInvitadoConservados.set(true);
          }
        } else {
          this.datosInvitadoConservados.set(true);
        }
        // Si la cuenta ya existía, conservamos el almacenamiento local. La
        // app no mezcla datos de dos usuarios ni descarta registros sin avisar.
      }

      this.esInvitado.set(esAnon);
      this.displayName.set(
        esAnon ? 'Invitado' : (firebaseUser.displayName ?? 'Usuario'),
      );
      this.email.set(firebaseUser.email ?? '');
      this.usuario.set(usuario);
      this.cargando.set(false);
      return esNuevo;
    } else {
      this._uid = null;
      this.datosInvitadoConservados.set(false);
      this.esInvitado.set(false);
      this.displayName.set('Usuario');
      this.email.set('');
      this.usuario.set(null);
      this.uidCuentaNueva = null;
    }
    this.cargando.set(false);
    return false;
  }

  async loginConGoogle(redirigir = true): Promise<void> {
    try {
      this.uidCuentaNueva = null;
      let usuarioAutenticado: User;
      if (Capacitor.isNativePlatform()) {
        // En nativo, signInWithPopup no funciona dentro del WebView.
        // Usamos el plugin nativo para obtener la credencial de Google y
        // luego autenticamos el SDK JS (@angular/fire) con ella.
        let result: Awaited<ReturnType<AuthService['obtenerCredencialGoogleNativa']>>;
        try {
          result = await this.obtenerCredencialGoogleNativa();
        } catch (error: any) {
          throw this.errorInicioGoogle('Selector de Google', error);
        }
        const idToken = result.credential?.idToken;
        if (!idToken) {
          throw new Error(
            'Google no devolvió el token de acceso. Verifica la huella SHA-1 de Play y actualiza google-services.json.',
          );
        }
        const credential = GoogleAuthProvider.credential(idToken);
        // No llamamos a procesarUsuario() a mano: signInWithCredential
        // SIEMPRE cambia el usuario actual, así que onAuthStateChanged se
        // dispara solo. Llamarlo también aquí lo ejecutaría dos veces para
        // el mismo login (ver el comentario en vincularConGoogle).
        try {
          const credencial = await signInWithCredential(this.auth, credential);
          usuarioAutenticado = credencial.user;
        } catch (error: any) {
          throw this.errorInicioGoogle('Firebase', error);
        }
      } else {
        const credencial = await signInWithPopup(this.auth, new GoogleAuthProvider());
        usuarioAutenticado = credencial.user;
      }
      if (redirigir) {
        await this.esperarUsuarioProcesado(usuarioAutenticado.uid);
        const rutaInicial = this.uidCuentaNueva === usuarioAutenticado.uid
          ? '/balance-inicial'
          : '/tabs/dashboard';
        await this.router.navigate([rutaInicial], { replaceUrl: true });
      }
    } catch (e) {
      console.error('Error al iniciar sesión con Google:', e);
      throw e;
    }
  }

  async entrarComoInvitado(): Promise<void> {
    await signInAnonymously(this.auth);
    await this.router.navigate(['/balance-inicial'], { replaceUrl: true });
  }

  private async esperarUsuarioProcesado(uid: string): Promise<void> {
    // Evita elegir la ruta antes de que onAuthStateChanged termine de leer o
    // crear el perfil, que es donde sabemos si esta cuenta es nueva.
    for (let intento = 0; intento < 120; intento++) {
      if (this.usuario()?.uid === uid && !this.cargando()) return;
      await new Promise<void>((resolve) => window.setTimeout(resolve, 50));
    }
  }

  private async obtenerCredencialGoogleNativa() {
    try {
      return await FirebaseAuthentication.signInWithGoogle();
    } catch (error: any) {
      const detalle = [error?.message, error?.errorMessage, error?.code]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      const sinCredenciales = detalle.includes('no credentials available')
        || detalle.includes('no credential available')
        || detalle.includes('nocredentialexception');

      if (!sinCredenciales) throw error;

      // Credential Manager puede no devolver credenciales aunque el usuario
      // tenga una cuenta de Google en el dispositivo. Reintentamos con el
      // selector de Google Play Services que el plugin aún soporta.
      console.warn('[Google Auth] Credential Manager no encontró credenciales; abriendo selector alternativo.');
      return FirebaseAuthentication.signInWithGoogle({ useCredentialManager: false });
    }
  }

  private errorInicioGoogle(etapa: string, error: any): Error {
    const mensaje = typeof error?.message === 'string' ? error.message : '';
    const codigo = typeof error?.code === 'string' || typeof error?.code === 'number'
      ? String(error.code) : (mensaje.match(/^\s*(\d{1,3})\s*:/)?.[1] ?? '');
    if (codigo === '12501' || /cancel(?:ed|led|ado|ada)/i.test(mensaje)) {
      return Object.assign(new Error('Inicio de sesión cancelado.'), { code: 'auth/popup-closed-by-user' });
    }
    // Los mensajes nativos pueden incluir datos de la cuenta. Solo mostramos
    // la etapa y el código para diagnosticar el fallo desde una versión de Play.
    return new Error(`No se pudo iniciar sesión. ${etapa}${codigo ? ` (${codigo})` : ''}.`);
  }

  async vincularConGoogle(): Promise<void> {
    const usuarioAntes = this.auth.currentUser;
    if (!usuarioAntes) return;
    const uidAntes = usuarioAntes.uid;
    const teniaDatosInvitado = this.guestStorage.hasData();
    console.log('[vincularConGoogle] uidAntes=', uidAntes, 'teniaDatosInvitado=', teniaDatosInvitado);

    await this.vincularOIniciarSesion();

    const usuarioDespues = this.auth.currentUser;
    console.log('[vincularConGoogle] uidDespues=', usuarioDespues?.uid, 'mismoUid=', usuarioDespues?.uid === uidAntes);
    if (usuarioDespues?.uid === uidAntes && teniaDatosInvitado) {
      console.log('[vincularConGoogle] migrando datos de invitado a', uidAntes);
      // El link fue exitoso: sigue siendo la MISMA cuenta (antes anónima,
      // ahora con Google agregado como proveedor), así que estos datos de
      // invitado sí le pertenecen y se migran a Firestore. onAuthStateChanged
      // NO se dispara en este caso concreto porque el uid no cambió, así que
      // hay que migrar y refrescar las señales (procesarUsuario) a mano.
      //
      // Si en cambio el uid CAMBIÓ (nos pasamos a una cuenta de Google que ya
      // existía, vía signInWithCredential dentro de vincularOIniciarSesion),
      // NO llamamos a procesarUsuario acá: signInWithCredential sí dispara
      // onAuthStateChanged por sí solo. Los datos locales se conservan para
      // evitar una pérdida silenciosa al entrar en una cuenta existente. Llamarlo
      // también acá lo ejecutaría DOS VECES para el mismo login — disparando
      // cuentaService.iniciar() dos veces sin desuscribirse entre medio (dos
      // listeners de Firestore en paralelo, cada uno con su propio
      // "primeraVez"), que era la causa real de que apareciera una "Cuenta
      // Principal" duplicada.
      try {
        await this.migrationService.migrate(uidAntes);
        this.guestStorage.clear();
        this.datosInvitadoConservados.set(false);
      } catch (e) {
        console.error('Error al migrar datos de invitado:', e);
        this.datosInvitadoConservados.set(true);
      }
      await this.procesarUsuario(usuarioDespues);
    }

    this.router.navigate(['/tabs/dashboard']);
  }

  private async vincularOIniciarSesion(): Promise<void> {
    const usuarioActual = this.auth.currentUser;
    if (!usuarioActual) return;

    if (Capacitor.isNativePlatform()) {
      // En nativo obtenemos la credencial vía el plugin y la vinculamos en el SDK JS.
      const result = await this.obtenerCredencialGoogleNativa();
      const idToken = result.credential?.idToken;
      console.log('[vincularOIniciarSesion] idToken obtenido=', !!idToken, 'email plugin=', (result.user as any)?.email);
      if (!idToken) throw new Error('No se pudo obtener el token de Google');
      const credential = GoogleAuthProvider.credential(idToken);
      try {
        await linkWithCredential(usuarioActual, credential);
        console.log('[vincularOIniciarSesion] linkWithCredential OK, mismo uid=', usuarioActual.uid);
      } catch (e: any) {
        console.log('[vincularOIniciarSesion] linkWithCredential FALLÓ, code=', e?.code, 'message=', e?.message);
        if (
          e.code === 'auth/credential-already-in-use' ||
          e.code === 'auth/email-already-in-use'
        ) {
          // La cuenta de Google ya existe: iniciamos sesión con ella.
          await signInWithCredential(this.auth, credential);
          console.log('[vincularOIniciarSesion] signInWithCredential OK, nuevo uid=', this.auth.currentUser?.uid);
        } else {
          throw e;
        }
      }
    } else {
      try {
        await linkWithPopup(usuarioActual, new GoogleAuthProvider());
      } catch (e: any) {
        if (
          e.code === 'auth/credential-already-in-use' ||
          e.code === 'auth/email-already-in-use'
        ) {
          const credential = GoogleAuthProvider.credentialFromError(e);
          if (credential) {
            await signInWithCredential(this.auth, credential);
          } else {
            throw e;
          }
        } else {
          throw e;
        }
      }
    }
  }

  async actualizarDivisa(nueva: Divisa): Promise<void> {
    const uid = this.uid;
    if (uid) {
      const ref = doc(this.firestore, `usuarios/${uid}`);
      updateDoc(ref, { divisa: nueva }).catch((e) => console.error('Error al actualizar divisa:', e));
    }
    this.usuario.update((u) => (u ? { ...u, divisa: nueva } : null));
  }

  async cerrarSesion(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await FirebaseAuthentication.signOut();
    }
    await signOut(this.auth);
    this.router.navigate(['/login']);
  }

  /** Elimina los documentos del usuario y su identidad de Firebase Authentication. */
  async eliminarCuentaCompleta(): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Inicia sesión para eliminar tu cuenta.');
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      throw new Error('Necesitas conexión a internet para eliminar tu cuenta y sus datos.');
    }

    // Firebase exige autenticación reciente para borrar una cuenta Google.
    if (!user.isAnonymous && user.providerData.some((p) => p.providerId === 'google.com')) {
      if (Capacitor.isNativePlatform()) {
        const result = await this.obtenerCredencialGoogleNativa();
        const idToken = result.credential?.idToken;
        if (!idToken) throw new Error('No se pudo verificar tu cuenta de Google.');
        await reauthenticateWithCredential(user, GoogleAuthProvider.credential(idToken));
      } else {
        await reauthenticateWithPopup(user, new GoogleAuthProvider());
      }
    }

    const uid = user.uid;
    const collections = ['categorias', 'cuentas', 'periodos', 'transacciones', 'traspasos', 'metas', 'pasivos'];
    for (const name of collections) {
      const snapshot = await getDocsFromServer(collection(this.firestore, `usuarios/${uid}/${name}`));
      for (let start = 0; start < snapshot.docs.length; start += 450) {
        const batch = writeBatch(this.firestore);
        snapshot.docs.slice(start, start + 450).forEach((item) => batch.delete(item.ref));
        await batch.commit();
      }
    }

    await deleteDoc(doc(this.firestore, `usuarios/${uid}`));
    await deleteUser(user);
    if (Capacitor.isNativePlatform()) {
      await FirebaseAuthentication.signOut().catch(() => undefined);
    }
    if (user.isAnonymous) this.guestStorage.clear();
    await this.router.navigate(['/login']);
  }

  private async cargarOCrearUsuario(
    firebaseUser: User,
  ): Promise<{ usuario: Usuario; esNuevo: boolean }> {
    const ref = doc(this.firestore, 'usuarios/' + firebaseUser.uid);

    // Leemos primero del caché local (instantáneo, sin red). getDoc() normal
    // por defecto intenta el servidor primero y espera su timeout interno
    // antes de caer al caché — eso es lo que hacía tardar el arranque de la
    // app sin conexión, ya que este await bloquea authService.cargando().
    try {
      const cacheSnap = await getDocFromCache(ref);
      if (cacheSnap.exists()) {
        return { usuario: cacheSnap.data() as Usuario, esNuevo: false };
      }
    } catch {
      // Sin nada en caché todavía (primer inicio en este dispositivo) —
      // seguimos con la lectura normal más abajo.
    }

    const snap = await getDoc(ref);

    if (snap.exists()) {
      return { usuario: snap.data() as Usuario, esNuevo: false };
    }

    const nuevo: Usuario = {
      uid: firebaseUser.uid,
      email: firebaseUser.email ?? '',
      divisa: 'DOP' as Divisa,
      tipoPeriodo: 'mensual' as TipoPeriodo,
      tema: 'claro',
      creadoEn: Date.now(),
    };

    setDoc(ref, nuevo).catch((e) => console.error('Error al crear usuario:', e));
    return { usuario: nuevo, esNuevo: true };
  }
}
