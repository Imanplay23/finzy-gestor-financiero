import { Injectable, inject } from '@angular/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { TransaccionService } from './transaccion.service';
import { PeriodoService } from './periodo.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private transaccionService = inject(TransaccionService);
  private periodoService = inject(PeriodoService);

  private yaNotificado80 = false;
  private yaNotificado100 = false;

  async init(): Promise<void> {
    const permisos = await LocalNotifications.requestPermissions();
    if (permisos.display !== 'granted') return;

    await this.cancelarTodas();
    await this.programarRecordatorioDiario();
    await this.programarResumenSemanal();
  }

  async verificarPresupuesto(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo || periodo.presupuesto <= 0) return;

    const total = this.transaccionService.totalGastadoPeriodo();
    const porcentaje = (total / periodo.presupuesto) * 100;

    if (porcentaje >= 100 && !this.yaNotificado100) {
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
    } else if (porcentaje >= 80 && !this.yaNotificado80) {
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
    const trigger = new Date();
    trigger.setHours(20, 0, 0, 0);
    if (trigger <= ahora) trigger.setDate(trigger.getDate() + 1);

    await LocalNotifications.schedule({
      notifications: [{
        id: 10,
        title: '📝 ¿Registraste tus gastos hoy?',
        body: 'Mantén tu presupuesto al día registrando tus gastos diarios.',
        schedule: { at: trigger, repeats: true, every: 'day' },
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

    const total = this.transaccionService.totalGastadoPeriodo();
    const periodo = this.periodoService.periodoActivo();
    const disponible = periodo ? periodo.presupuesto - total : 0;

    await LocalNotifications.schedule({
      notifications: [{
        id: 20,
        title: '📊 Resumen semanal — Finzy',
        body: periodo
          ? `Esta semana gastaste ${total.toFixed(2)}. Te quedan ${disponible.toFixed(2)} disponibles.`
          : 'Revisa tus gastos de esta semana en Finzy.',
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
