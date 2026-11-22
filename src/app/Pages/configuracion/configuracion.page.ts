import { Component, inject } from '@angular/core';
import {
  AlertController, ToastController, ModalController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonCard, IonCardHeader, IonCardTitle,
  IonItem, IonLabel, IonIcon, IonToggle,
  IonItemSliding, IonItemOptions, IonItemOption,
  IonNote, IonSelect, IonSelectOption, IonButtons, IonBackButton } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { RouterLink } from '@angular/router';
import {
  moonOutline, sunnyOutline, calendarOutline, cashOutline,
  personCircleOutline, logOutOutline, informationCircleOutline,
  createOutline, trashOutline, addCircleOutline,
  walletOutline, cardOutline, businessOutline, phonePortraitOutline,
  briefcaseOutline, homeOutline, carOutline,
  notificationsOutline, pricetagsOutline, chevronForwardOutline, logoGoogle,
  settingsOutline, refreshOutline, downloadOutline,
  helpCircleOutline, shieldCheckmarkOutline,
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
import { Divisa } from '../../Core/models';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { CategoriasModal } from '../../modals/categorias/categorias.modal';
import { Cuenta } from '../../Core/models';
import { TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';

@Component({
  selector: 'app-configuracion',
  templateUrl: 'configuracion.page.html',
  styleUrls: ['configuracion.page.scss'],
  imports: [RouterLink, IonBackButton, IonButtons, 
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonCard, IonCardHeader, IonCardTitle,
    IonItem, IonLabel, IonIcon, IonToggle,
    IonItemSliding, IonItemOptions, IonItemOption,
    IonNote, IonSelect, IonSelectOption,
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
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private modalCtrl = inject(ModalController);
  private tutorialService = inject(TutorialService);

  readonly divisas: { valor: Divisa; label: string }[] = [
    { valor: 'DOP', label: 'Peso dominicano (DOP)' },
    { valor: 'USD', label: 'Dólar estadounidense (USD)' },
    { valor: 'EUR', label: 'Euro (EUR)' },
    { valor: 'GBP', label: 'Libra esterlina (GBP)' },
    { valor: 'MXN', label: 'Peso mexicano (MXN)' },
    { valor: 'COP', label: 'Peso colombiano (COP)' },
  ];

  readonly version = '1.3.0';

  // displayName y email se leen directamente de authService.displayName() y authService.email() en el template

  constructor() {
    addIcons({
      moonOutline, sunnyOutline, calendarOutline, cashOutline,
      personCircleOutline, logOutOutline, informationCircleOutline,
      createOutline, trashOutline, addCircleOutline,
      walletOutline, cardOutline, businessOutline, phonePortraitOutline,
      briefcaseOutline, homeOutline, carOutline,
      notificationsOutline, pricetagsOutline, chevronForwardOutline, logoGoogle,
      settingsOutline, refreshOutline, downloadOutline,
      helpCircleOutline, shieldCheckmarkOutline,
    });
  }

  actualizandoTasas = false;

  verTutorial(): void {
    void this.tutorialService.openAgain();
  }

  get ultimaActualizacionTasas(): string | null {
    const ts = this.exchangeRateService.obtenerUltimaActualizacion();
    if (!ts) return null;
    return new Date(ts).toLocaleString('es-DO', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    });
  }

  async actualizarTasas(): Promise<void> {
    if (this.actualizandoTasas) return;
    this.actualizandoTasas = true;
    try {
      await this.exchangeRateService.actualizarTodas();
      await this.mostrarToast('Tasas de cambio actualizadas', 'success');
    } catch {
      await this.mostrarToast('No se pudieron actualizar las tasas. Revisa tu conexión.', 'danger');
    } finally {
      this.actualizandoTasas = false;
    }
  }

  async exportarMovimientos(): Promise<void> {
    try {
      const resultado = await this.transaccionService.exportarCSV();
      await this.mostrarToast(
        resultado === 'compartido'
          ? 'Elige una app o ubicación para guardar el archivo CSV.'
          : 'CSV descargado. Búscalo en la carpeta Descargas.',
        'success',
      );
    } catch (error: any) {
      if (error?.name !== 'AbortError') {
        await this.mostrarToast(error?.message ?? 'No se pudieron exportar los movimientos.', 'danger');
      }
    }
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
    try {
      const concedido = await this.notificationService.init();
      if (concedido) {
        await this.mostrarToast('Notificaciones reprogramadas', 'success');
      } else {
        await this.mostrarToast('Activa los permisos de notificación en los ajustes del sistema', 'warning');
      }
    } catch (e: any) {
      await this.mostrarToast(e.message ?? 'No se pudieron reprogramar las notificaciones', 'danger');
    }
  }
  
  async vincularConGoogle(): Promise<void> {
    try {
      await this.authService.vincularConGoogle();
      await this.mostrarToast('Cuenta vinculada con Google', 'success');
    } catch (e: any) {
      await this.mostrarToast(e.message ?? 'No se pudo vincular la cuenta', 'danger');
    }
  }

  async cambiarDivisa(nueva: Divisa): Promise<void> {
    const actual = this.authService.usuario()?.divisa ?? 'DOP';
    if (actual === nueva) return;

    const alert = await this.alertCtrl.create({
      header: 'Cambiar divisa',
      message: `Se convertirá el saldo de cada cuenta desde SU divisa actual a ${nueva}, usando la tasa de cambio correspondiente. Las cuentas que ya estén en ${nueva} no cambiarán de valor. ¿Continuar?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Convertir',
          handler: async () => {
            try {
              const cuentas = this.cuentaService.cuentas();

              // Divisas realmente presentes entre las cuentas del usuario.
              const divisasOrigen = Array.from(
                new Set(cuentas.map((c) => c.divisa ?? 'DOP')),
              );

              // Un factor por CADA divisa de origen distinta hacia la nueva divisa
              // (1 si esa divisa ya es la nueva, para no tocar esas cuentas).
              const factoresPorDivisa: Record<string, number> = {};
              for (const d of divisasOrigen) {
                factoresPorDivisa[d] =
                  d === nueva ? 1 : await this.exchangeRateService.getRate(d as Divisa, nueva);
              }

              // Factor por cuenta (según SU PROPIA divisa), para que periodos,
              // transacciones, traspasos y metas se conviertan con la tasa correcta
              // según la cuenta a la que pertenecen — no con un único factor global.
              const factorPorCuenta: Record<string, number> = {};
              for (const c of cuentas) {
                factorPorCuenta[c.id] = factoresPorDivisa[c.divisa ?? 'DOP'] ?? 1;
              }

              await Promise.all([
                this.cuentaService.convertirMontos(factoresPorDivisa, nueva),
                this.periodoService.convertirMontos(factorPorCuenta),
                this.transaccionService.convertirMontos(factorPorCuenta),
                this.traspasoService.convertirMontos(factorPorCuenta, nueva),
                this.metaService.convertirMontos(factorPorCuenta),
                // Los pasivos NO se tocan: tienen su propia divisa fija (Pasivo.divisa)
                // y no dependen de la divisa global del usuario.
              ]);
              await this.authService.actualizarDivisa(nueva);
              await this.mostrarToast(`Divisa cambiada a ${nueva}`, 'success');
            } catch {
              await this.mostrarToast('Error al obtener la tasa de cambio. Intenta de nuevo.', 'danger');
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

  async confirmarEliminarCuenta(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar cuenta y datos',
      message: 'Se eliminarán permanentemente tu perfil y los datos financieros sincronizados. Esta acción no se puede deshacer.',
      inputs: [{ name: 'confirmacion', type: 'text', placeholder: 'Escribe ELIMINAR' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar definitivamente', role: 'destructive',
          handler: async (data) => {
            if (data.confirmacion?.trim().toUpperCase() !== 'ELIMINAR') {
              await this.mostrarToast('Escribe ELIMINAR para confirmar.', 'warning');
              return false;
            }
            try {
              await this.authService.eliminarCuentaCompleta();
            } catch (error: any) {
              await this.mostrarToast(error?.message ?? 'No se pudo eliminar la cuenta.', 'danger');
              return false;
            }
            return true;
          },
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
