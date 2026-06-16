import { Component, inject, computed, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ModalController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonCard, IonCardContent,
  IonCardTitle, IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  settingsOutline, addOutline,
  walletOutline, cardOutline, cashOutline, businessOutline,
  phonePortraitOutline, briefcaseOutline, homeOutline, carOutline,
} from 'ionicons/icons';
import { TransaccionService } from '../services/transaccion.service';
import { PeriodoService } from '../services/periodo.service';
import { CuentaService } from '../services/cuenta.service';
import { AuthService } from '../services/auth.service';
import { AppCurrencyPipe } from '../pipes/currency.pipe';
import { NuevoGastoModal } from '../modals/nuevo-gasto/nuevo-gasto.modal';
import { Cuenta } from '../models';

@Component({
  selector: 'app-dashboard',
  templateUrl: 'dashboard.page.html',
  styleUrls: ['dashboard.page.scss'],
  imports: [
    DatePipe, DecimalPipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonIcon, IonCard, IonCardContent,
    IonCardTitle, IonFab, IonFabButton,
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
      100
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
    });
  }

  async ngOnInit(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    if (cuenta) {
      await this.periodoService.cargarPeriodoActivo(cuenta.id);
      const periodo = this.periodoService.periodoActivo();
      if (periodo) this.transaccionService.iniciar(periodo.id);
    }
  }

  ngOnDestroy(): void {
    this.transaccionService.detener();
  }

  seleccionarCuenta(cuenta: Cuenta): void {
    this.cuentaService.seleccionarCuenta(cuenta);
    this.transaccionService.detener();
    this.periodoService.cargarPeriodoActivo(cuenta.id).then(() => {
      const periodo = this.periodoService.periodoActivo();
      if (periodo) this.transaccionService.iniciar(periodo.id);
    });
  }

  async abrirNuevoGasto(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) {
      this.router.navigate(['/tabs/presupuesto']);
      return;
    }
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { periodoId: periodo.id },
    });
    await modal.present();
  }

  irAConfiguracion(): void {
    this.router.navigate(['/tabs/configuracion']);
  }

  irAPresupuesto(): void {
    this.router.navigate(['/tabs/presupuesto']);
  }
}
