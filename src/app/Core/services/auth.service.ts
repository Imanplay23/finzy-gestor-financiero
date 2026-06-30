import { Injectable, inject, signal } from '@angular/core';
import {
  Auth, GoogleAuthProvider, signInWithRedirect, signInAnonymously,
  linkWithRedirect, getRedirectResult, signOut, onAuthStateChanged, User,
} from '@angular/fire/auth';
import { Firestore, doc, setDoc, getDoc } from '@angular/fire/firestore';
import { Router } from '@angular/router';
import { Usuario, Divisa, TipoPeriodo } from '../models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private auth = inject(Auth);
  private firestore = inject(Firestore);
  private router = inject(Router);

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
        this.esInvitado.set(firebaseUser.isAnonymous);
        this.displayName.set(firebaseUser.isAnonymous ? 'Invitado' : (firebaseUser.displayName ?? 'Usuario'));
        this.email.set(firebaseUser.email ?? '');
        const usuario = await this.cargarOCrearUsuario(firebaseUser);
        this.usuario.set(usuario);
        if (this.router.url.startsWith('/login')) {
          this.router.navigate(['/tabs/dashboard']);
        }
      } else {
        this._uid = null;
        this.esInvitado.set(false);
        this.displayName.set('Usuario');
        this.email.set('');
        this.usuario.set(null);
      }
      this.cargando.set(false);
    });

    // Captura errores del flujo de redirect (ej: cuenta ya vinculada a otro usuario)
    getRedirectResult(this.auth).catch((e) => {
      console.error('Error en redirect de autenticación:', e);
    });
  }

  async loginConGoogle(): Promise<void> {
    const provider = new GoogleAuthProvider();
    await signInWithRedirect(this.auth, provider);
  }

  async entrarComoInvitado(): Promise<void> {
    const credencial = await signInAnonymously(this.auth);
    await this.cargarOCrearUsuario(credencial.user);
    this.router.navigate(['/tabs/dashboard']);
  }

  async vincularConGoogle(): Promise<void> {
    if (!this.auth.currentUser) return;
    const provider = new GoogleAuthProvider();
    await linkWithRedirect(this.auth.currentUser, provider);
  }

  async cerrarSesion(): Promise<void> {
    await signOut(this.auth);
    this.router.navigate(['/login']);
  }

  private async cargarOCrearUsuario(firebaseUser: User): Promise<Usuario> {
    const ref = doc(this.firestore, `usuarios/${firebaseUser.uid}`);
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
