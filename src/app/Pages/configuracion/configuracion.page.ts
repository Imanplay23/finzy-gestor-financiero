import { Component, inject } from '@angular/core';
import {
  AlertController, ToastController, ModalController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonCard, IonCardHeader, IonCardTitle,
  IonItem, IonLabel, IonIcon, IonToggle,
  IonItemSliding, IonItemOptions, IonItemOption,
  IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  moonOutline, sunnyOutline, calendarOutline, cashOutline,
  personCircleOutline, logOutOutline, informationCircleOutline,
  createOutline, trashOutline, addCircleOutline,
  walletOutline, cardOutline, businessOutline, phonePortraitOutline,
  briefcaseOutline, homeOutline, carOutline,
  notificationsOutline, pricetagsOutline, chevronForwardOutline, logoGoogle,
} from 'ionicons/icons';
import { ThemeService } from '../../Core/services/theme.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { NotificationService } from '../../Core/services/notification.service';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { CategoriasModal } from '../../modals/categorias/categorias.modal';
import { Cuenta } from '../../Core/models';

@Component({
  selector: 'app-configuracion',
  templateUrl: 'configuracion.page.html',
  styleUrls: ['configuracion.page.scss'],
  imports: [
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonCard, IonCardHeader, IonCardTitle,
    IonItem, IonLabel, IonIcon, IonToggle,
    IonItemSliding, IonItemOptions, IonItemOption,
    IonNote,
  ],
})
export class ConfiguracionPage {
  themeService = inject(ThemeService);
  cuentaService = inject(CuentaService);
  authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private modalCtrl = inject(ModalController);

  readonly version = '1.0.0';

  // displayName y email se leen directamente de authService.displayName() y authService.email() en el template

  constructor() {
    addIcons({
      moonOutline, sunnyOutline, calendarOutline, cashOutline,
      personCircleOutline, logOutOutline, informationCircleOutline,
      createOutline, trashOutline, addCircleOutline,
      walletOutline, cardOutline, businessOutline, phonePortraitOutline,
      briefcaseOutline, homeOutline, carOutline,
      notificationsOutline, pricetagsOutline, chevronForwardOutline, logoGoogle,
    });
  }

  async abrirCategorias(tipo: 'gasto' | 'ingreso'): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: CategoriasModal,
      componentProps: { tipo },
      breakpoints: [0, 0.9, 1],
      initialBreakpoint: 0.9,
    });
    await modal.present();
  }

  async abrirNuevaCuenta(cuenta?: Cuenta): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaCuentaModal,
      componentProps: { cuenta: cuenta ?? null, canDismiss: true },
      breakpoints: [0, 0.95, 1],
      initialBreakpoint: 0.95,
    });
    await modal.present();
  }

  async eliminarCuenta(cuenta: Cuenta): Promise<void> {
    if (this.cuentaService.cuentas().length <= 1) {
      await this.mostrarToast('Debes tener al menos una cuenta', 'warning');
      return;
    }

    const alert = await this.alertCtrl.create({
      header: 'Eliminar cuenta',
      message: `¿Eliminar "${cuenta.nombre}"? Se perderán todos sus datos.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.cuentaService.eliminar(cuenta.id);
            await this.mostrarToast('Cuenta eliminada', 'danger');
          },
        },
      ],
    });
    await alert.present();
  }

  async reprogramarNotificaciones(): Promise<void> {
    await this.notificationService.resetearAlertas();
    await this.mostrarToast('Notificaciones reprogramadas', 'success');
  }
  
  async vincularConGoogle(): Promise<void> {
    try {
      await this.authService.vincularConGoogle();
      await this.mostrarToast('Cuenta vinculada con Google', 'success');
    } catch (e: any) {
      await this.mostrarToast(e.message ?? 'No se pudo vincular la cuenta', 'danger');
    }
  }

  async cerrarSesion(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Cerrar sesión',
      message: '¿Estás seguro de que quieres cerrar sesión?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cerrar sesión',
          role: 'destructive',
          handler: () => this.authService.cerrarSesion(),
        },
      ],
    });
    await alert.present();
  }

  private async mostrarToast(message: string, color: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2000, color, position: 'bottom' });
    await toast.present();
  }
}
