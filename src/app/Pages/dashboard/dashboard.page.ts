import { Component, inject, computed, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ModalController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonCard, IonCardContent,
  IonCardTitle,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  settingsOutline,
  walletOutline, cardOutline, cashOutline, businessOutline,
  phonePortraitOutline, briefcaseOutline, homeOutline, carOutline,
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
      settingsOutline,
      walletOutline, cardOutline, cashOutline, businessOutline,
      phonePortraitOutline, briefcaseOutline, homeOutline, carOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    // Onboarding: si no hay cuentas, forzar creación
    if (this.cuentaService.cuentas().length === 0) {
      const modal = await this.modalCtrl.create({
        component: NuevaCuentaModal,
        componentProps: { canDismiss: false },
        canDismiss: false,
      });
      await modal.present();
      await modal.onWillDismiss();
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

  irAConfiguracion(): void {
    this.router.navigate(['/tabs/configuracion']);
  }

  irAPresupuesto(): void {
    this.router.navigate(['/tabs/presupuesto']);
  }
}
