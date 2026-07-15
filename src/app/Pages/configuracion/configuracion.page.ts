import { Component, inject } from '@angular/core';
import {
  AlertController,
  ToastController,
  ModalController,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonItem,
  IonLabel,
  IonIcon,
  IonToggle,
  IonItemSliding,
  IonItemOptions,
  IonItemOption,
  IonNote,
  IonSelect,
  IonSelectOption,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  moonOutline,
  sunnyOutline,
  calendarOutline,
  cashOutline,
  personCircleOutline,
  logOutOutline,
  informationCircleOutline,
  createOutline,
  trashOutline,
  addCircleOutline,
  walletOutline,
  cardOutline,
  businessOutline,
  phonePortraitOutline,
  briefcaseOutline,
  homeOutline,
  carOutline,
  notificationsOutline,
  pricetagsOutline,
  chevronForwardOutline,
  logoGoogle,
} from 'ionicons/icons';
import { ThemeService } from '../../Core/services/theme.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { NotificationService } from '../../Core/services/notification.service';
import { ExchangeRateService } from '../../Core/services/exchange-rate.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { TraspasoService } from '../../Core/services/traspaso.service';
import { MetaService } from '../../Core/services/meta.service';
import { PasivoService } from '../../Core/services/pasivo.service';
import { Divisa } from '../../Core/models';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { CategoriasModal } from '../../modals/categorias/categorias.modal';
import { Cuenta } from '../../Core/models';

@Component({
  selector: 'app-configuracion',
  templateUrl: 'configuracion.page.html',
  styleUrls: ['configuracion.page.scss'],
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonItem,
    IonLabel,
    IonIcon,
    IonToggle,
    IonItemSliding,
    IonItemOptions,
    IonItemOption,
    IonNote,
    IonSelect,
    IonSelectOption,
  ],
})
export class ConfiguracionPage {
  themeService = inject(ThemeService);
  cuentaService = inject(CuentaService);
  authService = inject(AuthService);
  private notificationService = inject(NotificationService);
  private exchangeRateService = inject(ExchangeRateService);
  private periodoService = inject(PeriodoService);
  private transaccionService = inject(TransaccionService);
  private traspasoService = inject(TraspasoService);
  private metaService = inject(MetaService);
  private pasivoService = inject(PasivoService);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private modalCtrl = inject(ModalController);

  readonly divisas: { valor: Divisa; label: string }[] = [
    { valor: 'DOP', label: 'Peso dominicano (DOP)' },
    { valor: 'USD', label: 'Dólar estadounidense (USD)' },
    { valor: 'EUR', label: 'Euro (EUR)' },
    { valor: 'GBP', label: 'Libra esterlina (GBP)' },
    { valor: 'MXN', label: 'Peso mexicano (MXN)' },
    { valor: 'COP', label: 'Peso colombiano (COP)' },
  ];

  readonly version = '1.0.0';

  // displayName y email se leen directamente de authService.displayName() y authService.email() en el template

  constructor() {
    addIcons({
      moonOutline,
      sunnyOutline,
      calendarOutline,
      cashOutline,
      personCircleOutline,
      logOutOutline,
      informationCircleOutline,
      createOutline,
      trashOutline,
      addCircleOutline,
      walletOutline,
      cardOutline,
      businessOutline,
      phonePortraitOutline,
      briefcaseOutline,
      homeOutline,
      carOutline,
      notificationsOutline,
      pricetagsOutline,
      chevronForwardOutline,
      logoGoogle,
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
      await this.mostrarToast(
        e.message ?? 'No se pudo vincular la cuenta',
        'danger',
      );
    }
  }

  async cambiarDivisa(nueva: Divisa): Promise<void> {
    const actual = this.authService.usuario()?.divisa ?? 'DOP';
    if (actual === nueva) return;

    const alert = await this.alertCtrl.create({
      header: '⚠️ Cambio de Divisa Global',
      message: `Estás a punto de cambiar la divisa a ${nueva} para TODAS tus cuentas. Se convertirán todos tus montos usando la tasa de cambio actual. Nota: Si solo quieres cambiar la divisa de una sola cuenta, cancela esta acción y edita la cuenta directamente.¿Continuar con el cambio global?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Convertir todo',
          handler: async () => {
            try {
              const factor = await this.exchangeRateService.getRate(
                actual,
                nueva,
              );
              await Promise.all([
                // Pasamos 'nueva' para que actualice el string de la divisa en la BD
                this.cuentaService.convertirMontos(factor, nueva),
                this.periodoService.convertirMontos(factor),
                this.transaccionService.convertirMontos(factor),
                this.traspasoService.convertirMontos(factor),
                this.metaService.convertirMontos(factor),
                this.pasivoService.convertirMontos(factor),
              ]);
              await this.authService.actualizarDivisa(nueva);
              await this.mostrarToast(
                `Divisa global cambiada a ${nueva}`,
                'success',
              );
            } catch {
              await this.mostrarToast(
                'Error al obtener la tasa de cambio. Intenta de nuevo.',
                'danger',
              );
            }
          },
        },
      ],
    });
    await alert.present();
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
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      color,
      position: 'bottom',
    });
    await toast.present();
  }
}
