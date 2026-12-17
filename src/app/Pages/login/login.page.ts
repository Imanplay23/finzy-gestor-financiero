import { Component, inject, signal } from '@angular/core';
import {
  IonContent, IonButton, IonIcon, IonSpinner, ToastController,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { logoGoogle, lockClosedOutline } from 'ionicons/icons';
import { AuthService } from '../../Core/services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: 'login.page.html',
  styleUrls: ['login.page.scss'],
  imports: [IonContent, IonButton, IonIcon, IonSpinner],
})
export class LoginPage {
  private authService = inject(AuthService);
  private toastCtrl = inject(ToastController);
  // Signal en vez de booleano: al cancelar el popup de Google el plugin nativo
  // resuelve la promesa FUERA de la zona de Angular, por lo que asignar un campo
  // normal no dispara change detection y el spinner se quedaba pegado. Un signal
  // notifica al change detection directamente, independientemente de la zona.
  cargando = signal(false);

  constructor() {
    addIcons({ logoGoogle, lockClosedOutline });
  }

  async login(): Promise<void> {
    this.cargando.set(true);
    try {
      await this.authService.loginConGoogle();
    } catch (e: any) {
      console.error('[Login] Falló el inicio de sesión con Google', {
        code: e?.code,
        message: e?.message,
        cause: e?.cause,
      });
      // El usuario cerró el selector de cuenta: no es un error a mostrar.
      const cancelado = e?.code === 'auth/popup-closed-by-user'
        || (e?.message ?? '').toLowerCase().includes('cancel');
      if (!cancelado) {
        const detalle = e?.message ?? 'No se pudo iniciar sesión con Google';
        const codigo = e?.code ? ` (código: ${e.code})` : '';
        const toast = await this.toastCtrl.create({
          message: `${detalle}${codigo}`,
          duration: 6000,
          color: 'danger',
          position: 'bottom',
        });
        await toast.present();
      }
    } finally {
      this.cargando.set(false);
    }
  }

  async continuarSinCuenta(): Promise<void> {
    this.cargando.set(true);
    try {
      await this.authService.entrarComoInvitado();
    } finally {
      this.cargando.set(false);
    }
  }
}
