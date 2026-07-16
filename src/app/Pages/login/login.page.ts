import { Component, inject } from '@angular/core';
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
  cargando = false;

  constructor() {
    addIcons({ logoGoogle, walletOutline });
  }

  async login(): Promise<void> {
    this.cargando = true;
    try {
      await this.authService.loginConGoogle();
    } catch {
      this.cargando = false;
    }
    
    finally {
      this.cargando = false;
    }
  }

  async continuarSinCuenta(): Promise<void> {
    this.cargando = true;
    try {
      await this.authService.entrarComoInvitado();
    } finally {
      this.cargando = false;
    }
  }
}
