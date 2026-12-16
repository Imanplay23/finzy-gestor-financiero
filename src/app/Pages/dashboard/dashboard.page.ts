import { Component, effect, inject, computed } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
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
import { Cuenta } from '../../Core/models';
import { TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';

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
export class DashboardPage {
  private router = inject(Router);
  private tutorialService = inject(TutorialService);
  private inicioBalanceRedirigido = false;

  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);
  cuentaService = inject(CuentaService);
  authService = inject(AuthService);

  balanceEnBanco = computed<number | null>(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return null;
    return periodo.presupuesto
      + this.transaccionService.totalIngresadoPeriodo()
      - this.transaccionService.totalGastadoOperativo()
      - this.transaccionService.totalAbonadoPasivos();
  });

  saldoDisponible = computed<number | null>(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return null;
    return periodo.presupuesto
      + this.transaccionService.totalIngresadoPeriodo()
      - this.transaccionService.totalGastadoPeriodo();
  });

  porcentajeUsado = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo || periodo.presupuesto === 0) return 0;
    const base = periodo.presupuesto + this.transaccionService.totalIngresadoPeriodo();
    return Math.min(
      (this.transaccionService.totalGastadoPeriodo() / base) * 100,
      100,
    );
  });

  colorBarra = computed(() => {
    const p = this.porcentajeUsado();
    if (p >= 90) return '#eb445a';
    if (p >= 70) return '#ffc409';
    return '#2dd36f';
  });

  mayoresGastos = computed(() => {
    return this.transaccionService.gastosCuentaActiva()
      .filter(t => !t.refTipo)
      .slice()
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 4);
  });

  mayoresIngresos = computed(() => {
    return this.transaccionService.ingresosCuentaActiva()
      .slice()
      .sort((a, b) => b.monto - a.monto)
      .slice(0, 4);
  });

  constructor() {
    addIcons({
      settingsOutline,
      walletOutline, cardOutline, cashOutline, businessOutline,
      phonePortraitOutline, briefcaseOutline, homeOutline, carOutline,
    });

    effect(() => {
      const usuario = this.authService.usuario();
      const cuenta = this.cuentaService.cuentaActiva();
      if (!usuario || !cuenta || !this.periodoService.periodoInicialCargado()
        || !this.periodoService.historialInicialCargado() || this.inicioBalanceRedirigido) return;

      const debeConfigurar = this.tutorialService.debePedirBalanceInicial(
        usuario.uid,
        !!this.periodoService.periodoActivo(),
        this.periodoService.historial().length > 0,
      );
      if (!debeConfigurar) return;

      this.inicioBalanceRedirigido = true;
      this.tutorialService.cerrar(false);
      window.setTimeout(() => {
        void this.router.navigate(['/balance-inicial']);
      }, 250);
    });
  }

  ionViewDidEnter(): void {
    if (!this.periodoService.periodoActivo()) return;
    void this.tutorialService.mostrarSiCorresponde('dashboard', [
      {
        target: '[data-tour="dashboard-accounts"]',
        eyebrow: 'Inicio · Cuentas',
        title: 'Tus cuentas de dinero',
        description: 'Cambia entre efectivo, banco u otras cuentas. Cada una conserva sus propios movimientos y balance.',
      },
      {
        target: '[data-tour="dashboard-balance"]',
        eyebrow: 'Inicio · Balance',
        title: this.periodoService.periodoActivo() ? 'Tu resumen financiero' : 'Configura tu balance inicial',
        description: this.periodoService.periodoActivo()
          ? 'Aquí ves el balance inicial, los ingresos, los gastos y lo que tienes disponible.'
          : 'Al configurar el balance principal, Finzy te devuelve a Inicio para que empieces a registrar movimientos.',
      },
    ]);
  }

  seleccionarCuenta(cuenta: Cuenta): void {
    this.cuentaService.seleccionarCuenta(cuenta);
    // DatabaseService reacciona al cambio de cuentaActiva automáticamente
  }

  irAConfiguracion(): void {
    this.router.navigate(['/tabs/configuracion']);
  }

  irAPresupuesto(): void {
    this.router.navigate(['/tabs/presupuesto']);
  }

  irAMovimientos(): void {
    this.router.navigate(['/tabs/movimientos']);
  }
}
