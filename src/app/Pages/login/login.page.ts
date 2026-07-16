import { Component, inject, signal } from '@angular/core';
import {
  IonContent, IonButton, IonIcon, IonSpinner,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { logoGoogle, walletOutline } from 'ionicons/icons';
import { AuthService } from '../../Core/services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: 'login.page.html',
  styleUrls: ['login.page.scss'],
  imports: [IonContent, IonButton, IonIcon, IonSpinner],
})
export class LoginPage {
  private authService = inject(AuthService);
  // Signal en vez de booleano: al cancelar el popup de Google el plugin nativo
  // resuelve la promesa FUERA de la zona de Angular, por lo que asignar un campo
  // normal no dispara change detection y el spinner se quedaba pegado. Un signal
  // notifica al change detection directamente, independientemente de la zona.
  cargando = signal(false);

  constructor() {
    addIcons({ logoGoogle, walletOutline });
  }

  async login(): Promise<void> {
    this.cargando.set(true);
    try {
      await this.authService.loginConGoogle();
    } catch {
      // Cancelado o error: el finally restablece el estado del botón.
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
