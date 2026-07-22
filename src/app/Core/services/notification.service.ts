import { Injectable, inject, effect } from '@angular/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { TransaccionService } from './transaccion.service';
import { PeriodoService } from './periodo.service';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private transaccionService = inject(TransaccionService);
  private periodoService = inject(PeriodoService);
  private authService = inject(AuthService);

  private yaNotificado80 = false;
  private yaNotificado100 = false;
  private periodoIdAnterior: string | null = null;
  private inicializado = false;

  constructor() {
    // Al iniciar sesión (cuenta real o invitado) pedimos permiso y programamos
    // el recordatorio diario y el resumen semanal una sola vez por sesión.
    effect(() => {
      if (this.authService.usuario() && !this.inicializado) {
        this.inicializado = true;
        void this.init();
      }
    });

    // Cada vez que cambian los gastos del periodo activo (o empieza un periodo
    // nuevo) revisamos si toca avisar por 80%/100% de presupuesto usado.
    effect(() => {
      const periodo = this.periodoService.periodoActivo();
      this.transaccionService.totalGastadoPeriodo();
      if ((periodo?.id ?? null) !== this.periodoIdAnterior) {
        this.periodoIdAnterior = periodo?.id ?? null;
        this.resetearAlertas();
      }
      void this.verificarPresupuesto();
    });
  }

  /** Pide permiso y (re)programa el recordatorio diario y el resumen semanal.
   *  Devuelve `false` si el usuario no concedió el permiso de notificaciones. */
  async init(): Promise<boolean> {
    const permisos = await LocalNotifications.requestPermissions();
    if (permisos.display !== 'granted') return false;

    await this.cancelarTodas();
    await this.programarRecordatorioDiario();
    await this.programarResumenSemanal();
    return true;
  }

  async verificarPresupuesto(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo || periodo.presupuesto <= 0) return;

    const total = this.transaccionService.totalGastadoPeriodo();
    const porcentaje = (total / periodo.presupuesto) * 100;

    if (porcentaje >= 100) {
      // Una vez notificado el 100%, el umbral del 80% queda cubierto y no debe
      // volver a avisar aunque el gasto baje de 100% otra vez (p. ej. al editar
      // o eliminar una transacción) y luego vuelva a cruzar el 80%.
      this.yaNotificado80 = true;
      if (this.yaNotificado100) return;
      this.yaNotificado100 = true;
      await LocalNotifications.schedule({
        notifications: [{
          id: 1,
          title: '🚨 Presupuesto agotado',
          body: 'Has gastado el 100% de tu presupuesto del periodo.',
          sound: 'default',
          extra: { tipo: 'presupuesto_100' },
        }],
      });
    } else if (porcentaje >= 80 && !this.yaNotificado80 && !this.yaNotificado100) {
      this.yaNotificado80 = true;
      await LocalNotifications.schedule({
        notifications: [{
          id: 2,
          title: '⚠️ Casi sin presupuesto',
          body: `Llevas el ${porcentaje.toFixed(0)}% de tu presupuesto del periodo.`,
          sound: 'default',
          extra: { tipo: 'presupuesto_80' },
        }],
      });
    }
  }

  resetearAlertas(): void {
    this.yaNotificado80 = false;
    this.yaNotificado100 = false;
  }

  private async programarRecordatorioDiario(): Promise<void> {
    const ahora = new Date();
    const trigger = new Date(Date.now() + 5 * 60 * 1000);
    trigger.setHours(20, 0, 0, 0);
    if (trigger <= ahora) trigger.setDate(trigger.getDate() + 1);

    await LocalNotifications.schedule({
      notifications: [{
        id: 10,
        title: '📝 ¿Registraste tus gastos hoy?',
        body: 'Mantén tu presupuesto al día registrando tus gastos diarios.',
        schedule: { at: trigger, repeats: true, every: 'minute' },
        sound: 'default',
        extra: { tipo: 'recordatorio_diario' },
      }],
    });
  }

  private async programarResumenSemanal(): Promise<void> {
    const ahora = new Date();
    const trigger = new Date();
    const diasParaDomingo = (7 - ahora.getDay()) % 7 || 7;
    trigger.setDate(ahora.getDate() + diasParaDomingo);
    trigger.setHours(10, 0, 0, 0);

    // El cuerpo NO lleva montos: al ser una notificación repetitiva ('repeats: true'),
    // el texto se fija una sola vez aquí y se reutiliza en cada disparo semanal, por lo
    // que cualquier cifra horneada en este momento quedaría desactualizada en la próxima.
    await LocalNotifications.schedule({
      notifications: [{
        id: 20,
        title: '📊 Resumen semanal — Finzy',
        body: 'Ya cerró tu semana. Entra a Finzy para ver cuánto gastaste y cuánto te queda disponible.',
        schedule: { at: trigger, repeats: true, every: 'week' },
        sound: 'default',
        extra: { tipo: 'resumen_semanal' },
      }],
    });
  }

  private async cancelarTodas(): Promise<void> {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  }
}
