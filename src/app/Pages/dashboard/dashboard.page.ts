import { Component, inject, computed, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ModalController, AlertController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonCard, IonCardContent,
  IonCardTitle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  settingsOutline, addOutline,
  walletOutline, cardOutline, cashOutline, businessOutline,
  phonePortraitOutline, briefcaseOutline, homeOutline, carOutline,
  createOutline, trashOutline,
} from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { Cuenta } from '../../Core/models';

@Component({
  selector: 'app-dashboard',
  templateUrl: 'dashboard.page.html',
  styleUrls: ['dashboard.page.scss'],
  imports: [
    DatePipe, DecimalPipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonIcon, IonCard, IonCardContent,
    IonCardTitle,
  ],
})
export class DashboardPage implements OnInit, OnDestroy {
  private router = inject(Router);
  private modalCtrl = inject(ModalController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);
  cuentaService = inject(CuentaService);
  authService = inject(AuthService);

  saldoDisponible = computed<number | null>(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return null;
    return periodo.presupuesto - this.transaccionService.totalGastadoPeriodo();
  });

  porcentajeUsado = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo || periodo.presupuesto === 0) return 0;
    return Math.min(
      (this.transaccionService.totalGastadoPeriodo() / periodo.presupuesto) * 100,
      100,
    );
  });

  colorBarra = computed(() => {
    const p = this.porcentajeUsado();
    if (p >= 90) return '#eb445a';
    if (p >= 70) return '#ffc409';
    return '#2dd36f';
  });

  constructor() {
    addIcons({
      settingsOutline, addOutline,
      walletOutline, cardOutline, cashOutline, businessOutline,
      phonePortraitOutline, briefcaseOutline, homeOutline, carOutline,
      createOutline, trashOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    // Si no hay cuentas, forzar onboarding
    if (this.cuentaService.cuentas().length === 0) {
      await this.abrirNuevaCuenta(false);
      return;
    }
    await this.cargarDatosCuentaActiva();
  }

  ngOnDestroy(): void {
    this.transaccionService.detener();
  }

  private async cargarDatosCuentaActiva(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    if (!cuenta) return;
    await this.periodoService.cargarPeriodoActivo(cuenta.id);
    const periodo = this.periodoService.periodoActivo();
    if (periodo) this.transaccionService.iniciar(periodo.id);
  }

  async seleccionarCuenta(cuenta: Cuenta): Promise<void> {
    this.cuentaService.seleccionarCuenta(cuenta);
    this.transaccionService.detener();
    await this.periodoService.cargarPeriodoActivo(cuenta.id);
    const periodo = this.periodoService.periodoActivo();
    if (periodo) this.transaccionService.iniciar(periodo.id);
  }

  async abrirNuevaCuenta(canDismiss = true): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaCuentaModal,
      componentProps: { canDismiss },
      canDismiss,
      breakpoints: canDismiss ? [0, 0.9, 1] : undefined,
      initialBreakpoint: canDismiss ? 0.9 : undefined,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) {
      await this.cargarDatosCuentaActiva();
      this.toast('Cuenta creada', 'success');
    }
  }

  async editarCuenta(cuenta: Cuenta, event: Event): Promise<void> {
    event.stopPropagation();
    const modal = await this.modalCtrl.create({
      component: NuevaCuentaModal,
      componentProps: { cuenta },
      breakpoints: [0, 0.9, 1],
      initialBreakpoint: 0.9,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) this.toast('Cuenta actualizada', 'success');
  }

  async eliminarCuenta(cuenta: Cuenta, event: Event): Promise<void> {
    event.stopPropagation();
    if (this.cuentaService.cuentas().length <= 1) {
      this.toast('Debes tener al menos una cuenta', 'warning');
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
            await this.cargarDatosCuentaActiva();
            this.toast('Cuenta eliminada', 'dark');
          },
        },
      ],
    });
    await alert.present();
  }

  irAConfiguracion(): void {
    this.router.navigate(['/tabs/configuracion']);
  }

  irAPresupuesto(): void {
    this.router.navigate(['/tabs/presupuesto']);
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({
      message: msg, duration: 2000, color, position: 'top',
    });
    await t.present();
  }
}
