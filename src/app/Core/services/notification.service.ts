import { Injectable, inject, effect } from '@angular/core';
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { TransaccionService } from './transaccion.service';
import { PeriodoService } from './periodo.service';
import { AuthService } from './auth.service';
import { CategoriaService } from './categoria.service';
import { MetaService } from './meta.service';
import { PasivoService } from './pasivo.service';
import { CuentaService } from './cuenta.service';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private transaccionService = inject(TransaccionService);
  private periodoService = inject(PeriodoService);
  private authService = inject(AuthService);
  private categoriaService = inject(CategoriaService);
  private metaService = inject(MetaService);
  private pasivoService = inject(PasivoService);
  private cuentaService = inject(CuentaService);

  private uidConfigurado: string | null = null;
  private notificacionesHabilitadas = false;
  private firmaRecordatorios = '';
  private firmaReporteSemanal = '';
  private reporteSemanalProgramando = false;
  private reporteSemanalPendiente = false;
  private alertasEnCurso = new Set<string>();

  constructor() {
    void App.addListener('appStateChange', ({ isActive }) => {
      if (isActive && this.notificacionesHabilitadas) {
        void this.programarResumenSemanal();
      }
    });
    void LocalNotifications.addListener('localNotificationReceived', ({ extra }) => {
      if (extra?.['tipo'] === 'resumen_semanal' && this.notificacionesHabilitadas) {
        this.firmaReporteSemanal = '';
        void this.programarResumenSemanal();
      }
    });

    effect(() => {
      const uid = this.authService.usuario()?.uid ?? null;
      if (uid === this.uidConfigurado) return;
      this.uidConfigurado = uid;
      this.notificacionesHabilitadas = false;
      this.firmaRecordatorios = '';
      this.firmaReporteSemanal = '';
      if (!uid) {
        void this.cancelarTodas();
      } else {
        void this.init();
      }
    });

    effect(() => {
      this.periodoService.periodoActivo();
      this.transaccionService.totalGastadoPeriodo();
      this.transaccionService.totalIngresadoPeriodo();
      this.transaccionService.gastosOperativosPorCategoria();
      this.transaccionService.transacciones();
      this.cuentaService.cuentaActiva();
      const metas = this.metaService.metas();
      const pasivos = this.pasivoService.pasivos();
      if (!this.notificacionesHabilitadas) return;

      void this.verificarPresupuesto();
      void this.verificarLimitesCategoria();
      const firma = JSON.stringify({
        metas: metas.map((m) => [m.id, m.fechaLimite, m.montoActual, m.montoObjetivo]),
        pasivos: pasivos.map((p) => [p.id, p.fechaVencimiento, p.montoPagado, p.montoTotal]),
      });
      if (firma !== this.firmaRecordatorios) {
        this.firmaRecordatorios = firma;
        void this.programarRecordatoriosFinancieros();
      }
    });
  }

  /** Pide permiso y (re)programa el recordatorio diario y el resumen semanal.
   *  Devuelve `false` si el usuario no concedió el permiso de notificaciones. */
  async init(): Promise<boolean> {
    const permisos = await LocalNotifications.requestPermissions();
    if (permisos.display !== 'granted') {
      this.notificacionesHabilitadas = false;
      return false;
    }

    await this.cancelarTodas();
    this.notificacionesHabilitadas = true;
    await this.programarRecordatorioDiario();
    await this.programarResumenSemanal();
    await this.programarRecordatoriosFinancieros();
    await this.verificarPresupuesto();
    await this.verificarLimitesCategoria();
    return true;
  }

  async verificarPresupuesto(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;

    // Igual que en Inicio, los ingresos aumentan el dinero que se puede gastar.
    const baseDisponible = periodo.presupuesto + this.transaccionService.totalIngresadoPeriodo();
    if (baseDisponible <= 0) return;
    const total = this.transaccionService.totalGastadoPeriodo();
    const porcentaje = (total / baseDisponible) * 100;
    const clave = this.claveAlerta('periodo', periodo.id);
    if (porcentaje < 80) {
      this.limpiarNotificado(clave + ':80');
      this.limpiarNotificado(clave + ':100');
      return;
    }
    if (porcentaje < 100) this.limpiarNotificado(clave + ':100');

    if (porcentaje >= 100) {
      this.marcarNotificado(clave + ':80');
      await this.notificarUnaVez(clave + ':100', '🚨 Presupuesto agotado',
        'Las salidas de dinero alcanzaron el disponible del periodo, incluyendo los ingresos registrados.', 'presupuesto_100');
    } else if (porcentaje >= 80) {
      await this.notificarUnaVez(clave + ':80', '⚠️ Casi sin presupuesto',
        `Las salidas utilizaron el ${porcentaje.toFixed(0)}% del disponible, incluyendo tus ingresos.`, 'presupuesto_80');
    }
  }

  private async verificarLimitesCategoria(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;
    const gastado = this.transaccionService.gastosOperativosPorCategoria();
    for (const [categoriaId, limite] of Object.entries(periodo.presupuestosCategoria ?? {})) {
      if (limite <= 0) continue;
      const porcentaje = ((gastado[categoriaId] ?? 0) / limite) * 100;
      const categoria = this.categoriaService.nombrePorId(categoriaId);
      const clave = this.claveAlerta('categoria', periodo.id + ':' + categoriaId + ':' + limite);
      if (porcentaje < 80) {
        this.limpiarNotificado(clave + ':80');
        this.limpiarNotificado(clave + ':100');
        continue;
      }
      if (porcentaje < 100) this.limpiarNotificado(clave + ':100');
      if (porcentaje >= 100) {
        this.marcarNotificado(clave + ':80');
        await this.notificarUnaVez(clave + ':100', '🔴 Límite de categoría superado',
          `Has gastado ${porcentaje.toFixed(0)}% del límite de ${categoria}, contando solo gastos de esa categoría.`,
          'categoria_100', { categoriaId });
      } else if (porcentaje >= 80) {
        await this.notificarUnaVez(clave + ':80', '🟠 Límite de categoría cerca',
          `Has utilizado el ${porcentaje.toFixed(0)}% del límite de ${categoria}, contando solo gastos de esa categoría.`,
          'categoria_80', { categoriaId });
      }
    }
  }

  private async notificarUnaVez(
    clave: string, titulo: string, cuerpo: string, tipo: string,
    extra: Record<string, string> = {},
  ): Promise<void> {
    if (this.yaNotificado(clave) || this.alertasEnCurso.has(clave)) return;
    this.alertasEnCurso.add(clave);
    try {
      await LocalNotifications.schedule({
        notifications: [{
          id: this.idEstable(clave), title: titulo, body: cuerpo, sound: 'default',
          extra: { tipo, ...extra },
        }],
      });
      this.marcarNotificado(clave);
    } finally {
      this.alertasEnCurso.delete(clave);
    }
  }

  private claveAlerta(tipo: string, id: string): string {
    return 'finzy-alerta:' + (this.authService.uid ?? 'guest') + ':' + tipo + ':' + id;
  }

  private yaNotificado(clave: string): boolean {
    try { return localStorage.getItem(clave) === '1'; } catch { return false; }
  }

  private marcarNotificado(clave: string): void {
    try { localStorage.setItem(clave, '1'); } catch { /* Continúa sin deduplicación persistente. */ }
  }

  private limpiarNotificado(clave: string): void {
    try { localStorage.removeItem(clave); } catch { /* Continúa sin deduplicación persistente. */ }
  }

  private idEstable(valor: string): number {
    let hash = 0;
    for (const char of valor) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) | 0;
    return 1000 + Math.abs(hash % 2_000_000_000);
  }

  private async cancelarPorTipo(tipos: string[]): Promise<void> {
    const pendientes = await LocalNotifications.getPending();
    const cancelar = pendientes.notifications
      .filter((n) => tipos.includes(String(n.extra?.['tipo'] ?? '')))
      .map((n) => ({ id: n.id }));
    if (cancelar.length > 0) await LocalNotifications.cancel({ notifications: cancelar });
  }

  private async programarRecordatoriosFinancieros(): Promise<void> {
    await this.cancelarPorTipo(['pasivo_vencimiento', 'meta_aporte']);
    const metas = this.metaService.metasActivas();
    if (metas.length > 0) {
      await LocalNotifications.schedule({
        notifications: [{
          id: 30,
          title: '🎯 Un pequeño aporte acerca tu meta',
          body: metas.length === 1
            ? `Recuerda aportar a tu meta “${metas[0].nombre}”.`
            : `Tienes ${metas.length} metas activas. Elige una y registra un aporte esta semana.`,
          schedule: { at: this.proximoDomingo(19, 0), repeats: true, every: 'week' },
          sound: 'default',
          extra: { tipo: 'meta_aporte' },
        }],
      });
    }

    const ahora = new Date();
    const avisos: Array<{
      id: number; title: string; body: string; schedule: { at: Date };
      sound: string; extra: Record<string, string>;
    }> = [];
    for (const pasivo of this.pasivoService.pasivosActivos()) {
      const [anio, mes, dia] = pasivo.fechaVencimiento.split('-').map(Number);
      if (!anio || !mes || !dia) continue;
      const fechaFin = new Date(anio, mes - 1, dia, 23, 59, 59);
      if (fechaFin <= ahora) continue;
      for (const diasAntes of [3, 0]) {
        const fechaAviso = new Date(anio, mes - 1, dia - diasAntes, 9, 0, 0);
        if (fechaAviso <= ahora) continue;
        avisos.push({
          id: this.idEstable('pasivo:' + pasivo.id + ':' + pasivo.fechaVencimiento + ':' + diasAntes),
          title: diasAntes === 0 ? '📅 Pasivo vence hoy' : '⏰ Pasivo próximo a vencer',
          body: diasAntes === 0
            ? `Hoy vence “${pasivo.descripcion}”.`
            : `En 3 días vence “${pasivo.descripcion}”.`,
          schedule: { at: fechaAviso },
          sound: 'default',
          extra: { tipo: 'pasivo_vencimiento', pasivoId: pasivo.id },
        });
      }
    }
    if (avisos.length > 0) await LocalNotifications.schedule({ notifications: avisos });
  }

  private proximoDomingo(hora: number, minuto: number): Date {
    const ahora = new Date();
    const fecha = new Date(ahora);
    fecha.setDate(ahora.getDate() + ((7 - ahora.getDay()) % 7));
    fecha.setHours(hora, minuto, 0, 0);
    if (fecha <= ahora) fecha.setDate(fecha.getDate() + 7);
    return fecha;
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
    if (this.reporteSemanalProgramando) {
      this.reporteSemanalPendiente = true;
      return;
    }

    this.reporteSemanalProgramando = true;
    try {
      do {
        this.reporteSemanalPendiente = false;
        await this.actualizarReporteSemanalProgramado();
      } while (this.reporteSemanalPendiente);
    } finally {
      this.reporteSemanalProgramando = false;
    }
  }

  private async actualizarReporteSemanalProgramado(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    if (!cuenta) {
      await this.cancelarPorTipo(['resumen_semanal']);
      this.firmaReporteSemanal = '';
      return;
    }

    const hoy = new Date();
    const fin = this.fechaLocal(hoy);
    const inicioDate = new Date(hoy);
    inicioDate.setDate(inicioDate.getDate() - 6);
    const inicio = this.fechaLocal(inicioDate);
    const movimientos = (await this.transaccionService.obtenerTransaccionesEntreFechas(inicio, fin))
      .filter((t) => t.cuentaId === cuenta.id);

    const gastos = movimientos.filter((t) => t.tipo === 'gasto')
      .reduce((total, t) => total + t.monto, 0);
    const ingresos = movimientos.filter((t) => t.tipo === 'ingreso')
      .reduce((total, t) => total + t.monto, 0);
    const gastoPorCategoria = new Map<string, number>();
    for (const movimiento of movimientos) {
      if (movimiento.tipo !== 'gasto' || movimiento.refTipo || movimiento.categoriaId === 'diferencia_balance') continue;
      gastoPorCategoria.set(
        movimiento.categoriaId,
        (gastoPorCategoria.get(movimiento.categoriaId) ?? 0) + movimiento.monto,
      );
    }
    const categoriaPrincipal = [...gastoPorCategoria.entries()].sort((a, b) => b[1] - a[1])[0];
    const proximoReporte = this.proximoDomingo(10, 0);
    const firma = JSON.stringify([
      cuenta.id, inicio, fin, proximoReporte.getTime(), gastos, ingresos,
      [...gastoPorCategoria.entries()].sort(([a], [b]) => a.localeCompare(b)),
    ]);
    if (firma === this.firmaReporteSemanal) return;

    const ventana = `${this.formatearDia(inicioDate)}–${this.formatearDia(hoy)}`;
    let cuerpo: string;
    if (movimientos.length === 0) {
      cuerpo = `Del ${ventana}: no registraste ingresos ni gastos en ${cuenta.nombre}.`;
    } else {
      const neto = ingresos - gastos;
      const netoTexto = `${neto >= 0 ? '+' : '−'}${this.formatearMonto(Math.abs(neto), cuenta.divisa)}`;
      cuerpo = `Del ${ventana}: gastaste ${this.formatearMonto(gastos, cuenta.divisa)} e ingresaste ${this.formatearMonto(ingresos, cuenta.divisa)}. Neto ${netoTexto}.`;
      if (categoriaPrincipal) {
        const nombre = this.categoriaService.nombrePorId(categoriaPrincipal[0]);
        cuerpo += ` Mayor gasto: ${nombre}.`;
      }
    }

    await this.cancelarPorTipo(['resumen_semanal']);
    await LocalNotifications.schedule({
      notifications: [{
        id: 20,
        title: `📊 Reporte semanal · ${cuenta.nombre}`,
        body: cuerpo,
        schedule: { at: proximoReporte },
        sound: 'default',
        extra: { tipo: 'resumen_semanal', cuentaId: cuenta.id, inicio, fin },
      }],
    });
    this.firmaReporteSemanal = firma;
  }

  private fechaLocal(fecha: Date): string {
    const anio = fecha.getFullYear();
    const mes = (fecha.getMonth() + 1).toString().padStart(2, '0');
    const dia = fecha.getDate().toString().padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  }

  private formatearDia(fecha: Date): string {
    return new Intl.DateTimeFormat('es-DO', { day: 'numeric', month: 'short' }).format(fecha);
  }

  private formatearMonto(monto: number, divisa: string): string {
    try {
      return new Intl.NumberFormat('es-DO', {
        style: 'currency', currency: divisa, maximumFractionDigits: 2,
      }).format(monto);
    } catch {
      return `${monto.toFixed(2)} ${divisa}`;
    }
  }

  private async cancelarTodas(): Promise<void> {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  }
}
