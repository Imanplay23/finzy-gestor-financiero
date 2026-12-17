import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonContent, IonButton, IonIcon, IonInput, IonItem, IonLabel,
  IonSegment, IonSegmentButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { cashOutline, calendarOutline, walletOutline } from 'ionicons/icons';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';
import { TipoPeriodo } from '../../Core/models';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-balance-inicial',
  standalone: true,
  templateUrl: './balance-inicial.page.html',
  styleUrl: './balance-inicial.page.scss',
  imports: [
    FormsModule, AppCurrencyPipe,
    IonContent, IonButton, IonIcon, IonInput, IonItem, IonLabel,
    IonSegment, IonSegmentButton,
    KeyboardFlowDirective,
  ],
})
export class BalanceInicialPage {
  private router = inject(Router);
  private periodoService = inject(PeriodoService);
  private tutorialService = inject(TutorialService);

  readonly cuentaService = inject(CuentaService);
  readonly authService = inject(AuthService);
  readonly guardando = signal(false);
  readonly monto = signal<number | null>(null);
  readonly tipo = signal<TipoPeriodo>('mensual');

  readonly tipos: { value: TipoPeriodo; label: string; detalle: string }[] = [
    { value: 'semanal', label: 'Semanal', detalle: '7 días' },
    { value: 'quincenal', label: 'Quincenal', detalle: '15 días' },
    { value: 'mensual', label: 'Mensual', detalle: '30 días' },
  ];

  constructor() {
    addIcons({ cashOutline, calendarOutline, walletOutline });
    this.tipo.set(this.authService.usuario()?.tipoPeriodo ?? 'mensual');
  }

  get divisa(): string {
    return this.cuentaService.cuentaActiva()?.divisa ?? this.authService.usuario()?.divisa ?? 'DOP';
  }

  cambiarTipo(event: CustomEvent): void {
    this.tipo.set(event.detail.value as TipoPeriodo);
  }

  async guardar(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    const monto = Number(this.monto());
    if (!cuenta) return;
    if (!Number.isFinite(monto) || monto <= 0) return;

    this.guardando.set(true);
    try {
      await this.periodoService.crear(cuenta.id, Math.round(monto * 100) / 100, this.tipo());
      if (this.authService.uid) this.tutorialService.completarBalanceInicial(this.authService.uid);
      await this.router.navigate(['/tabs/dashboard'], { replaceUrl: true });
    } catch (error) {
      console.error('No se pudo guardar el balance inicial:', error);
      this.guardando.set(false);
    }
  }

  async posponer(): Promise<void> {
    if (this.authService.uid) this.tutorialService.posponerBalanceInicial(this.authService.uid);
    await this.router.navigate(['/tabs/dashboard'], { replaceUrl: true });
  }
}
