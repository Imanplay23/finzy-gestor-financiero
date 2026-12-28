import { Component, inject, signal, computed } from '@angular/core';
import { DatePipe, DecimalPipe, KeyValuePipe } from '@angular/common';
import {
  ModalController, AlertController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonSegment, IonSegmentButton, IonLabel,
  IonCard, IonCardContent, IonCardHeader, IonCardTitle,
  IonItem, IonNote, IonList, IonButton, IonIcon, IonBadge,
  IonFab, IonFabButton, IonItemSliding, IonItemOptions, IonItemOption,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, calendarOutline, trophyOutline, cardOutline,
  closeCircleOutline, createOutline, checkmarkCircleOutline,
  trendingDownOutline, trendingUpOutline, walletOutline,
  trashOutline, flagOutline, alertCircleOutline,
  chevronDownOutline, chevronUpOutline,
  fastFoodOutline, carOutline, gameControllerOutline, medkitOutline,
  schoolOutline, ellipsisHorizontalOutline, scaleOutline, pricetagOutline,
} from 'ionicons/icons';
import { PeriodoService } from '../../Core/services/periodo.service';
import { AuthService } from '../../Core/services/auth.service';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { MetaService } from '../../Core/services/meta.service';
import { PasivoService } from '../../Core/services/pasivo.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoPeriodoModal } from '../../modals/nuevo-periodo/nuevo-periodo.modal';
import { NuevaMetaModal } from '../../modals/nueva-meta/nueva-meta.modal';
import { NuevoPasivoModal } from '../../modals/nuevo-pasivo/nuevo-pasivo.modal';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { DetallePeriodoModal } from '../../modals/detalle-periodo/detalle-periodo.modal';
import { MetaAhorro, Pasivo, Periodo, Divisa } from '../../Core/models';
import { GuiaPaso, TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';

type Segmento = 'periodo' | 'metas' | 'pasivos';

@Component({
  selector: 'app-presupuesto',
  templateUrl: 'presupuesto.page.html',
  styleUrls: ['presupuesto.page.scss'],
  imports: [
    DatePipe, DecimalPipe, KeyValuePipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonSegment, IonSegmentButton, IonLabel,
    IonCard, IonCardContent, IonCardHeader, IonCardTitle,
    IonItem, IonNote, IonList, IonButton, IonIcon, IonBadge,
    IonFab, IonFabButton, IonItemSliding, IonItemOptions, IonItemOption,
  ],
})
export class PresupuestoPage {
  private modalCtrl = inject(ModalController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);
  private tutorialService = inject(TutorialService);

  periodoService = inject(PeriodoService);
  authService = inject(AuthService);
  transaccionService = inject(TransaccionService);
  cuentaService = inject(CuentaService);
  metaService = inject(MetaService);
  pasivoService = inject(PasivoService);
  categoriaService = inject(CategoriaService);

  segmento = signal<Segmento>('periodo');

  // 👇 MODIFICADO: Retorna una función de filtrado limpio por ID específico de Meta
  obtenerHistorialAportes(metaId: string) {
    return this.transaccionService.gastosCuentaActiva().filter(t =>
      t.refId === metaId && t.refTipo === 'meta'
    );
  }

  // 👇 MODIFICADO: Los pasivos son visibles desde todas las cuentas, así que el
  // historial de abonos usa el stream global (todas las cuentas y periodos),
  // no las transacciones del periodo activo, que solo cubren la cuenta actual.
  obtenerHistorialAbonos(pasivoId: string) {
    return this.transaccionService.abonosPasivos().filter(t => t.refId === pasivoId);
  }

  nombreCuenta(cuentaId: string): string {
    return this.cuentaService.cuentas().find(c => c.id === cuentaId)?.nombre ?? cuentaId;
  }

  porcentajeUsado = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return 0;
    const disponible = periodo.presupuesto + this.transaccionService.totalIngresadoPeriodo();
    if (disponible <= 0) return 0;
    return Math.min(
      (this.transaccionService.totalGastadoPeriodo() / disponible) * 100,
      100,
    );
  });

  presupuestosCategoria = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return [];
    return this.categoriaService.categoriasGasto().map((categoria) => {
      const gastado = this.transaccionService.gastosPeriodoActivo()
        .filter((t) => t.categoriaId === categoria.id && !t.refTipo)
        .reduce((total, t) => total + t.monto, 0);
      const limite = periodo.presupuestosCategoria?.[categoria.id] ?? null;
      return {
        ...categoria,
        gastado,
        limite,
        porcentaje: limite ? Math.min((gastado / limite) * 100, 100) : 0,
        restante: limite === null ? null : limite - gastado,
      };
    });
  });

  colorBarra = computed(() => {
    const p = this.porcentajeUsado();
    if (p >= 90) return '#eb445a';
    if (p >= 70) return '#ffc409';
    return '#2dd36f';
  });

  balanceEnBanco = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return 0;
    return periodo.presupuesto
      + this.transaccionService.totalIngresadoPeriodo()
      - this.transaccionService.totalGastadoOperativo()
      - this.transaccionService.totalAbonadoPasivos();
  });

  saldoDisponible = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return 0;
    return periodo.presupuesto
      + this.transaccionService.totalIngresadoPeriodo()
      - this.transaccionService.totalGastadoPeriodo();
  });

  proyeccionCierre = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return null;
    const inicio = new Date(`${periodo.fechaInicio}T00:00:00`).getTime();
    const fin = new Date(`${periodo.fechaFin}T00:00:00`).getTime();
    if (!Number.isFinite(inicio) || !Number.isFinite(fin) || fin < inicio) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const diasTotal = Math.floor((fin - inicio) / 86_400_000) + 1;
    if (hoy.getTime() < inicio) return 0;
    const diasUsados = Math.min(diasTotal, Math.floor((Math.min(hoy.getTime(), fin) - inicio) / 86_400_000) + 1);
    return Math.round((this.transaccionService.totalGastadoOperativo() / diasUsados) * diasTotal * 100) / 100;
  });

  ritmoDiarioGasto = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return 0;
    const inicio = new Date(`${periodo.fechaInicio}T00:00:00`).getTime();
    const fin = new Date(`${periodo.fechaFin}T00:00:00`).getTime();
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (!Number.isFinite(inicio) || !Number.isFinite(fin) || hoy.getTime() < inicio) return 0;
    const dias = Math.max(1, Math.floor((Math.min(hoy.getTime(), fin) - inicio) / 86_400_000) + 1);
    return this.transaccionService.totalGastadoOperativo() / dias;
  });

  diasRestantesPeriodo = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return 0;
    const fin = new Date(`${periodo.fechaFin}T00:00:00`);
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.max(0, Math.ceil((fin.getTime() - hoy.getTime()) / 86_400_000));
  });

  contextoCierrePeriodo = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return '';
    const fin = new Date(`${periodo.fechaFin}T00:00:00`).getTime();
    if (!Number.isFinite(fin)) return 'Fecha de cierre no disponible';
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const diferencia = Math.ceil((fin - hoy.getTime()) / 86_400_000);
    if (diferencia < 0) return `El periodo terminó hace ${Math.abs(diferencia)} ${Math.abs(diferencia) === 1 ? 'día' : 'días'}`;
    if (diferencia === 0) return 'El periodo cierra hoy';
    return `Quedan ${diferencia} ${diferencia === 1 ? 'día' : 'días'}`;
  });

  disponibleProyectado = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    const proyeccion = this.proyeccionCierre();
    if (!periodo || proyeccion === null) return null;
    return periodo.presupuesto + this.transaccionService.totalIngresadoPeriodo()
      - proyeccion
      - this.transaccionService.totalAportadoMetas()
      - this.transaccionService.totalAbonadoPasivos();
  });

  constructor() {
    addIcons({
      addOutline, calendarOutline, trophyOutline, cardOutline,
      closeCircleOutline, createOutline, checkmarkCircleOutline,
      trendingDownOutline, trendingUpOutline, walletOutline,
      trashOutline, flagOutline, alertCircleOutline,
      chevronDownOutline, chevronUpOutline,
      fastFoodOutline, carOutline, gameControllerOutline, medkitOutline,
      schoolOutline, ellipsisHorizontalOutline, scaleOutline, pricetagOutline,
    });
  }

  ionViewDidEnter(): void {
    window.setTimeout(() => void this.mostrarGuiaSegmento(), 350);
  }

  private pasivosExpandidos = signal<Set<string>>(new Set());

  historialVisible(pasivoId: string): boolean {
    return this.pasivosExpandidos().has(pasivoId);
  }

  toggleHistorialAbonos(pasivoId: string, event: Event): void {
    event.stopPropagation();
    const actual = new Set(this.pasivosExpandidos());
    if (actual.has(pasivoId)) {
      actual.delete(pasivoId);
    } else {
      actual.add(pasivoId);
    }
    this.pasivosExpandidos.set(actual);
  }

  porcentajeMeta(m: MetaAhorro): number {
    if (m.montoObjetivo <= 0) return 0;
    return Math.min((m.montoActual / m.montoObjetivo) * 100, 100);
  }

  porcentajePasivo(p: Pasivo): number {
    if (p.montoTotal <= 0) return 0;
    return Math.min((p.montoPagado / p.montoTotal) * 100, 100);
  }

  restanteMeta(m: MetaAhorro): number {
    return Math.max(0, m.montoObjetivo - m.montoActual);
  }

  restantePasivo(p: Pasivo): number {
    return Math.max(0, p.montoTotal - p.montoPagado);
  }

  private diasHasta(fecha: string): number | null {
    const fechaLocal = new Date(`${fecha.slice(0, 10)}T00:00:00`);
    if (Number.isNaN(fechaLocal.getTime())) return null;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    return Math.round((fechaLocal.getTime() - hoy.getTime()) / 86_400_000);
  }

  contextoFechaMeta(m: MetaAhorro): string {
    const dias = this.diasHasta(m.fechaLimite);
    if (dias === null) return 'Sin fecha límite válida';
    if (dias < 0) return `Plazo vencido hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}`;
    if (dias === 0) return 'La meta vence hoy';
    return `Meta para el ${new Date(`${m.fechaLimite.slice(0, 10)}T00:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short', year: 'numeric' })} · ${dias} días`;
  }

  aporteDiarioMeta(m: MetaAhorro): number | null {
    const dias = this.diasHasta(m.fechaLimite);
    if (dias === null || dias <= 0 || this.restanteMeta(m) <= 0) return null;
    return this.restanteMeta(m) / dias;
  }

  contextoFechaPasivo(p: Pasivo): string {
    const dias = this.diasHasta(p.fechaVencimiento);
    if (dias === null) return 'Fecha de vencimiento no disponible';
    if (dias < 0) return `Vencido hace ${Math.abs(dias)} ${Math.abs(dias) === 1 ? 'día' : 'días'}`;
    if (dias === 0) return 'Vence hoy';
    if (dias === 1) return 'Vence mañana';
    return `Vence en ${dias} días · ${new Date(`${p.fechaVencimiento.slice(0, 10)}T00:00:00`).toLocaleDateString('es', { day: 'numeric', month: 'short' })}`;
  }

  pasivoVencido(p: Pasivo): boolean {
    const dias = this.diasHasta(p.fechaVencimiento);
    return dias !== null && dias < 0;
  }

  async abrirNuevaMeta(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaMetaModal,
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) this.toast('Meta creada', 'success');
  }

  async editarMeta(m: MetaAhorro): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaMetaModal,
      componentProps: { meta: m },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) this.toast('Meta actualizada', 'success');
  }

  async aportarMeta(m: MetaAhorro): Promise<void> {
    const divisaCuenta = this.cuentaService.cuentaActiva()?.divisa ?? 'DOP';
    const saldoDisponible = this.saldoDisponible();
    const formatoMonto = (monto: number, divisa: string) => new Intl.NumberFormat('es-DO', {
      style: 'currency', currency: divisa, maximumFractionDigits: 2,
    }).format(monto);
    const alert = await this.alertCtrl.create({
      header: `Aportar a "${m.nombre}"`,
      subHeader: `Ahorrado: ${formatoMonto(m.montoActual, divisaCuenta)} de ${formatoMonto(m.montoObjetivo, divisaCuenta)}`,
      message: `Te faltan ${formatoMonto(this.restanteMeta(m), divisaCuenta)} para completar esta meta. Disponible en tu cuenta: ${formatoMonto(saldoDisponible, divisaCuenta)}.`,
      cssClass: 'aporte-meta-alert',
      inputs: [{ name: 'monto', type: 'number', placeholder: `Monto en ${divisaCuenta}`, min: 0, max: Math.min(saldoDisponible, this.restanteMeta(m)), attributes: { inputmode: 'decimal', step: '0.01' } }],
      buttons: [
        { text: 'Ahora no', role: 'cancel', cssClass: 'alert-cancel' },
        {
          text: 'Registrar aporte',
          cssClass: 'aporte-confirm-button',
          handler: async (data) => {
            const monto = parseFloat(data.monto);
            if (!monto || monto <= 0) return false;
            if (monto > this.saldoDisponible()) {
              this.toast('Saldo insuficiente para este aporte', 'danger');
              return false;
            }
            if (monto > this.restanteMeta(m)) {
              this.toast('El aporte supera lo que falta para completar la meta', 'danger');
              return false;
            }
            const periodo = this.periodoService.periodoActivo();
            const catId = this.categoriaService.categoriaMetaAhorro()?.id ?? 'meta_ahorro';
            await this.transaccionService.aportarAMeta(m, monto, {
              tipo: 'gasto',
              descripcion: `Meta: ${m.nombre}`,
              monto,
              categoriaId: catId,
              fecha: new Date().toISOString().split('T')[0],
              hora: this.transaccionService.horaFormateada(),
              periodoId: periodo?.id ?? '',
              refId: m.id,
              refTipo: 'meta',
              divisaOrigen: this.cuentaService.cuentaActiva()?.divisa,
            });
            this.toast('Aporte registrado', 'success');
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  // 👇 MODIFICADO: Lógica inteligente de eliminación consultando si devuelve fondos
  async eliminarMeta(m: MetaAhorro): Promise<void> {
    const botonesAlert = [
      { text: 'Cancelar', role: 'cancel' },
      {
        text: 'Solo eliminar',
        role: 'destructive',
        handler: async () => {
          await this.metaService.eliminar(m.id);
          this.toast('Meta eliminada sin devolver dinero', 'dark');
        }
      }
    ];

    // Si tiene acumulado fondos guardados, le agregamos la opción contable de reversión
    if (m.montoActual > 0) {
      botonesAlert.splice(1, 0, {
        text: 'Devolver dinero a Disponible',
        role: '',
        handler: async () => {
          const periodo = this.periodoService.periodoActivo();
          if (periodo) {
            // Creamos una transacción de ingreso compensatoria para reponer el balance
            await this.transaccionService.agregar({
              tipo: 'ingreso',
              descripcion: `Reversión por cancelación: ${m.nombre}`,
              monto: m.montoActual,
              categoriaId: 'otros',
              fecha: new Date().toISOString().split('T')[0],
              hora: this.transaccionService.horaFormateada(),
              periodoId: periodo.id
            });
          }
          await this.metaService.eliminar(m.id);
          this.toast(`Meta eliminada y dinero devuelto`, 'success');
        }
      });
    }

    const alert = await this.alertCtrl.create({
      header: 'Eliminar meta',
      message: m.montoActual > 0 
        ? `¿Qué deseas hacer con los RD$${m.montoActual} acumulados de la meta "${m.nombre}"?`
        : `¿Eliminar "${m.nombre}"?`,
      buttons: botonesAlert,
    });
    await alert.present();
  }

  async abrirNuevoPasivo(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevoPasivoModal,
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) this.toast('Pasivo registrado', 'success');
  }

  async editarPasivo(p: Pasivo): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevoPasivoModal,
      componentProps: { pasivo: p },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) this.toast('Pasivo actualizado', 'success');
  }

  async abonarPasivo(p: Pasivo): Promise<void> {
    const divisaCuenta = this.cuentaService.cuentaActiva()?.divisa ?? 'DOP';
    const saldoDisponible = this.saldoDisponible();
    const formatoMonto = (monto: number, divisa: string) => new Intl.NumberFormat('es-DO', {
      style: 'currency', currency: divisa, maximumFractionDigits: 2,
    }).format(monto);
    const alert = await this.alertCtrl.create({
      header: `Abonar a "${p.descripcion}"`,
      subHeader: `Saldo pendiente: ${formatoMonto(this.restantePasivo(p), p.divisa)}`,
      message: `Disponible en tu cuenta (${divisaCuenta}): ${formatoMonto(saldoDisponible, divisaCuenta)}. El abono se convertirá a ${p.divisa} al registrarse.`,
      cssClass: 'abono-pasivo-alert',
      inputs: [{ name: 'monto', type: 'number', placeholder: `Monto en ${divisaCuenta}`, min: 0, max: saldoDisponible, attributes: { inputmode: 'decimal', step: '0.01' } }],
      buttons: [
        { text: 'Ahora no', role: 'cancel', cssClass: 'alert-cancel' },
        {
          text: 'Registrar abono',
          cssClass: 'abono-confirm-button',
          handler: async (data) => {
            const monto = parseFloat(data.monto);
            if (!monto || monto <= 0) return false;
            if (monto > this.saldoDisponible()) {
              this.toast('Saldo insuficiente para este abono', 'danger');
              return false;
            }
            const periodo = this.periodoService.periodoActivo();
            const catId = this.categoriaService.categoriaPagoPasivo()?.id ?? 'pago_pasivo';
            const movimiento = {
              tipo: 'gasto' as const,
              descripcion: `Pasivo: ${p.descripcion}`,
              monto,
              categoriaId: catId,
              fecha: new Date().toISOString().split('T')[0],
              hora: this.transaccionService.horaFormateada(),
              periodoId: periodo?.id ?? '',
              refId: p.id,
              refTipo: 'pasivo' as const,
              divisaOrigen: divisaCuenta,
            };
            try {
              if (this.authService.esInvitado()) {
                await this.pasivoService.abonar(p.id, monto, divisaCuenta as Divisa);
                await this.transaccionService.agregar(movimiento);
              } else {
                await this.pasivoService.abonarConMovimiento(p.id, monto, divisaCuenta as Divisa, movimiento);
              }
            } catch (error) {
              const mensaje = error instanceof Error ? error.message : '';
              this.toast(
                mensaje.includes('supera el saldo pendiente')
                  ? 'El abono supera la deuda pendiente. Ajusta el monto.'
                  : 'No se pudo registrar el abono. Revisa la conexión o la tasa de cambio.',
                'danger',
              );
              return false;
            }
            this.toast('Abono registrado', 'success');
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  async eliminarPasivo(p: Pasivo): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar pasivo',
      message: `¿Eliminar "${p.descripcion}"? Los abonos ya pagados se mantendrán en tu balance histórico.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.pasivoService.eliminar(p.id);
            this.toast('Pasivo eliminado', 'dark');
          },
        },
      ],
    });
    await alert.present();
  }

  abrirNuevo(): void {
    if (this.segmento() === 'metas') this.abrirNuevaMeta();
    else if (this.segmento() === 'pasivos') this.abrirNuevoPasivo();
  }

  cambiarSegmento(ev: CustomEvent): void {
    this.segmento.set(ev.detail.value as Segmento);
    window.setTimeout(() => void this.mostrarGuiaSegmento(), 250);
  }

  private async mostrarGuiaSegmento(): Promise<void> {
    const pasos: Record<Segmento, GuiaPaso[]> = {
      periodo: [
        {
          target: '[data-tour="budget-tabs"]', eyebrow: 'Presupuesto · Periodo',
          title: 'Organiza tu dinero por periodos',
          description: 'El periodo define el balance inicial y el tiempo que quieres controlar: semanal, quincenal o mensual.',
        },
        this.periodoService.periodoActivo()
          ? {
              target: '[data-tour="period-summary"]', eyebrow: 'Presupuesto · Periodo',
              title: 'Sigue tu balance',
              description: 'Consulta lo gastado, lo ingresado, el disponible y los límites de cada categoría.',
            }
          : {
              target: '[data-tour="period-empty"]', eyebrow: 'Presupuesto · Periodo',
              title: 'Empieza con tu balance inicial',
              description: 'Pulsa Crear periodo para definir el monto disponible y la duración de tu primer periodo.',
            },
      ],
      metas: [
        { target: '[data-tour="budget-tabs"]', eyebrow: 'Presupuesto · Metas', title: 'Ahorra para tus planes', description: 'Aquí puedes crear metas, registrar aportes y seguir cuánto te falta.' },
        { target: '[data-tour="meta-example"]', eyebrow: 'Presupuesto · Metas', title: 'Revisa el progreso', description: 'Toca una meta para aportar. Desliza a la derecha para editarla y a la izquierda para eliminarla.' },
        { target: '[data-tour="budget-add"]', eyebrow: 'Presupuesto · Metas', title: 'Crea una meta', description: 'Usa este botón para definir el objetivo, el monto y la fecha que quieres alcanzar.' },
      ],
      pasivos: [
        { target: '[data-tour="budget-tabs"]', eyebrow: 'Presupuesto · Pasivos', title: 'Controla tus deudas', description: 'Consulta aquí los pasivos, sus fechas, cuotas y saldos pendientes.' },
        { target: '[data-tour="pasivo-example"]', eyebrow: 'Presupuesto · Pasivos', title: 'Abona y revisa el saldo', description: 'Toca un pasivo para registrar un abono. Desliza a la derecha para editarlo y a la izquierda para eliminarlo.' },
        { target: '[data-tour="budget-add"]', eyebrow: 'Presupuesto · Pasivos', title: 'Registra un pasivo', description: 'Añade una deuda para dar seguimiento al monto pendiente y sus fechas de pago.' },
      ],
    };
    await this.tutorialService.mostrarSiCorresponde(this.segmento(), pasos[this.segmento()]);
  }

  async abrirNuevoPeriodo(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    if (!cuenta) {
      const alert = await this.alertCtrl.create({
        header: 'Primero crea una cuenta',
        message: 'El periodo necesita una cuenta donde registrar el balance y los movimientos.',
        buttons: [
          { text: 'Ahora no', role: 'cancel' },
          { text: 'Crear cuenta', role: 'crear-cuenta' },
        ],
      });
      await alert.present();
      const { role } = await alert.onDidDismiss();
      if (role === 'crear-cuenta') {
        const modalCuenta = await this.modalCtrl.create({
          component: NuevaCuentaModal,
          componentProps: { cuenta: null, canDismiss: true },
          breakpoints: [0, 0.95, 1],
          initialBreakpoint: 0.95,
        });
        await modalCuenta.present();
      }
      return;
    }

    const modal = await this.modalCtrl.create({
      component: NuevoPeriodoModal,
      componentProps: { cuentaId: cuenta.id },
      breakpoints: [0, 0.75, 1],
      initialBreakpoint: 0.75,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.creado) {
      await this.periodoService.cargarHistorial(cuenta.id);
      const periodo = this.periodoService.periodoActivo();
      if (periodo) this.transaccionService.iniciar(periodo.id);
      this.toast('Periodo creado', 'success');
    }
  }

  async editarPresupuesto(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;

    const alert = await this.alertCtrl.create({
      header: 'Editar presupuesto',
      inputs: [{
        name: 'presupuesto',
        type: 'number',
        value: periodo.presupuesto,
        placeholder: 'Nuevo presupuesto',
        min: 1,
      }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Guardar',
          handler: async (data) => {
            const val = parseFloat(data.presupuesto);
            if (!val || val <= 0) return false;
            await this.periodoService.actualizarPresupuesto(periodo.id, val);
            this.toast('Presupuesto actualizado', 'success');
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  async editarPresupuestoCategoria(categoria: { id: string; nombre: string; limite: number | null }): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;
    const alert = await this.alertCtrl.create({
      header: `Límite de ${categoria.nombre}`,
      message: 'Define un tope para esta categoría durante el periodo actual. Déjalo vacío para quitar el límite.',
      inputs: [{ name: 'limite', type: 'number', value: categoria.limite ?? undefined, min: 0, placeholder: 'Sin límite' }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        { text: 'Quitar', role: 'destructive', handler: async () => {
          await this.periodoService.actualizarPresupuestoCategoria(periodo, categoria.id, null);
          await this.toast('Límite eliminado', 'medium');
        } },
        { text: 'Guardar', handler: async (data) => {
          const limite = Number(data.limite);
          if (!Number.isFinite(limite) || limite <= 0) return false;
          try {
            await this.periodoService.actualizarPresupuestoCategoria(periodo, categoria.id, limite);
            await this.toast('Límite actualizado', 'success');
            return true;
          } catch {
            await this.toast('No se pudo guardar el límite. Revisa tu conexión.', 'danger');
            return false;
          }
        } },
      ],
    });
    await alert.present();
  }

  async cerrarPeriodo(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;

    const alert = await this.alertCtrl.create({
      header: 'Cerrar periodo',
      message: '¿Estás seguro de que deseas cerrar el periodo activo? Esta acción no se puede deshacer.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cerrar periodo',
          role: 'destructive',
          handler: async () => {
            await this.periodoService.cerrar(
              periodo,
              this.transaccionService.totalGastadoPeriodo(),
              this.transaccionService.totalIngresadoPeriodo(),
            );
            this.transaccionService.detener();
            const cuenta = this.cuentaService.cuentaActiva();
            if (cuenta) await this.periodoService.cargarHistorial(cuenta.id);
            this.toast('Periodo cerrado', 'warning');
          },
        },
      ],
    });
    await alert.present();
  }

  async verDetallePeriodo(periodo: Periodo): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: DetallePeriodoModal,
      componentProps: { periodo },
      breakpoints: [0, 0.95, 1],
      initialBreakpoint: 0.95,
    });
    await modal.present();
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({
      message: msg, duration: 2000, color, position: 'top',
    });
    await t.present();
  }
}
