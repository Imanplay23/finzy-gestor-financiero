import { Component, inject } from '@angular/core';
import { AlertController, ToastController, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonButton, IonSpinner } from '@ionic/angular/standalone';
import { AuthService } from '../../Core/services/auth.service';

@Component({
  standalone: true,
  selector: 'app-eliminar-cuenta',
  template: `
    <ion-header><ion-toolbar>
      <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/configuracion" text=""></ion-back-button></ion-buttons>
      <ion-title>Eliminar perfil</ion-title>
    </ion-toolbar></ion-header>
    <ion-content class="ion-padding delete-content">
      <ion-card><ion-card-header><ion-card-title>Eliminación de perfil y datos</ion-card-title></ion-card-header>
        <ion-card-content>
          <p>Finzy eliminará tu perfil, datos financieros sincronizados y credenciales. La eliminación es permanente y requiere conexión a internet.</p>
          <p>Si tienes una cuenta de Google, inicia sesión con la misma cuenta que usas en Finzy. Si estás en la aplicación y usas modo invitado, inicia la eliminación desde Configuración.</p>
          @if (authService.cargando()) { <ion-spinner></ion-spinner> }
          @else if (authService.usuario()) {
            <p>Sesión activa: {{ authService.email() || 'modo invitado' }}</p>
            <ion-button expand="block" color="danger" (click)="confirmar()" [disabled]="eliminando">
              {{ eliminando ? 'Eliminando datos…' : 'Eliminar cuenta y datos' }}
            </ion-button>
          } @else {
            <ion-button expand="block" (click)="iniciarSesion()" [disabled]="eliminando">Iniciar sesión con Google</ion-button>
          }
        </ion-card-content>
      </ion-card>
    </ion-content>
  `,
  styles: [`
    .delete-content { max-width: 720px; margin-inline: auto; }
    ion-card { margin: 0; }
    ion-card-content { line-height: 1.55; }
  `],
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonButton, IonSpinner],
})
export class EliminarCuentaPage {
  authService = inject(AuthService);
  private alerts = inject(AlertController);
  private toasts = inject(ToastController);
  eliminando = false;

  async iniciarSesion(): Promise<void> {
    try { await this.authService.loginConGoogle(false); }
    catch { await this.mensaje('No se pudo iniciar sesión. Inténtalo de nuevo.', 'danger'); }
  }

  async confirmar(): Promise<void> {
    const alert = await this.alerts.create({
      header: 'Eliminar cuenta y datos',
      message: 'Esta acción elimina de forma permanente tu perfil de Finzy y los registros financieros sincronizados. Escribe ELIMINAR para confirmarla.',
      inputs: [{ name: 'confirmacion', type: 'text', placeholder: 'ELIMINAR' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Eliminar definitivamente', role: 'destructive', handler: async (data) => {
          if (data.confirmacion?.trim().toUpperCase() !== 'ELIMINAR') {
            await this.mensaje('Escribe ELIMINAR para confirmar.', 'warning');
            return false;
          }
          this.eliminando = true;
          try { await this.authService.eliminarCuentaCompleta(); }
          catch (e: any) { this.eliminando = false; await this.mensaje(e?.message ?? 'No se pudo completar la eliminación.', 'danger'); return false; }
          return true;
        } },
      ],
    });
    await alert.present();
  }

  private async mensaje(message: string, color: string): Promise<void> {
    const toast = await this.toasts.create({ message, color, duration: 2600, position: 'bottom' });
    await toast.present();
  }
}
