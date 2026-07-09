import { Injectable, inject, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import {
  Auth, GoogleAuthProvider,
  signInWithPopup, signInWithCredential,
  linkWithPopup, linkWithCredential,
  signInAnonymously, signOut, onAuthStateChanged, User,
} from '@angular/fire/auth';
import { Firestore, doc, setDoc, getDoc, updateDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { Usuario, Divisa, TipoPeriodo } from '../models';
import { GuestStorageService } from './guest-storage.service';
import { MigrationService } from './migration.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private router = inject(Router);
  private guestStorage = inject(GuestStorageService);
  private migrationService = inject(MigrationService);

  readonly usuario = signal<Usuario | null>(null);
  readonly cargando = signal(true);
  readonly displayName = signal<string>('Usuario');
  readonly email = signal<string>('');
  readonly esInvitado = signal(false);

  private _uid: string | null = null;

  get uid(): string | null {
    return this._uid;
  }

  constructor() {
    onAuthStateChanged(this.auth, async (firebaseUser) => {
      if (firebaseUser) {
        this._uid = firebaseUser.uid;
        const esAnon = firebaseUser.isAnonymous;

        if (!esAnon && this.guestStorage.hasData()) {
          try {
            await this.migrationService.migrate(firebaseUser.uid);
            this.guestStorage.clear();
          } catch (e) {
            console.error('Error al migrar datos de invitado:', e);
          }
        }

        this.esInvitado.set(esAnon);
        this.displayName.set(esAnon ? 'Invitado' : (firebaseUser.displayName ?? 'Usuario'));
        this.email.set(firebaseUser.email ?? '');
        const usuario = await this.cargarOCrearUsuario(firebaseUser);
        this.usuario.set(usuario);
      } else {
        this._uid = null;
        this.esInvitado.set(false);
        this.displayName.set('Usuario');
        this.email.set('');
        this.usuario.set(null);
      }
      this.cargando.set(false);
    });
  }

  async loginConGoogle(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      // El plugin maneja el flujo nativo y actualiza Firebase Auth automáticamente
      await FirebaseAuthentication.signInWithGoogle();
      // onAuthStateChanged se dispara solo — no necesitamos navegar aquí
    } else {
      const result = await signInWithPopup(this.auth, new GoogleAuthProvider());
      await this.cargarOCrearUsuario(result.user);
      this.router.navigate(['/tabs/dashboard']);
    }
  }

  async entrarComoInvitado(): Promise<void> {
    await signInAnonymously(this.auth);
    this.router.navigate(['/tabs/dashboard']);
  }

  async vincularConGoogle(): Promise<void> {
    if (!this.auth.currentUser) return;

    if (Capacitor.isNativePlatform()) {
      // Obtener token de Google via el plugin nativo
      const result = await FirebaseAuthentication.signInWithGoogle();
      const idToken = result.credential?.idToken;
      if (!idToken) throw new Error('No se pudo obtener el token de Google');
      const credential = GoogleAuthProvider.credential(idToken);
      try {
        await linkWithCredential(this.auth.currentUser, credential);
      } catch (e: any) {
        if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
          await signInWithCredential(this.auth, credential);
          this.router.navigate(['/tabs/dashboard']);
        } else {
          throw e;
        }
      }
    } else {
      try {
        await linkWithPopup(this.auth.currentUser, new GoogleAuthProvider());
      } catch (e: any) {
        if (e.code === 'auth/credential-already-in-use' || e.code === 'auth/email-already-in-use') {
          const credential = GoogleAuthProvider.credentialFromError(e);
          if (credential) {
            await signInWithCredential(this.auth, credential);
            this.router.navigate(['/tabs/dashboard']);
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
      await updateDoc(ref, { divisa: nueva });
    }
    this.usuario.update(u => u ? { ...u, divisa: nueva } : null);
  }

  async cerrarSesion(): Promise<void> {
    if (Capacitor.isNativePlatform()) {
      await FirebaseAuthentication.signOut();
    }
    await signOut(this.auth);
    this.router.navigate(['/login']);
  }

  private async cargarOCrearUsuario(firebaseUser: User): Promise<Usuario> {
    const ref = doc(this.firestore, 'usuarios/' + firebaseUser.uid);
    const snap = await getDoc(ref);

    if (snap.exists()) {
      return snap.data() as Usuario;
    }

    const nuevo: Usuario = {
      uid: firebaseUser.uid,
      email: firebaseUser.email ?? '',
      divisa: 'DOP' as Divisa,
      tipoPeriodo: 'mensual' as TipoPeriodo,
      tema: 'claro',
      creadoEn: Date.now(),
    };

    await setDoc(ref, nuevo);
    return nuevo;
  }
}
