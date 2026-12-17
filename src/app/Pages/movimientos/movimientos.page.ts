import { Component, inject, signal, computed } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  ModalController,
  ToastController,
  AlertController,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonContent,
  IonButtons,
  IonButton,
  IonIcon,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSearchbar,
  IonSelect,
  IonSelectOption,
  IonList,
  IonItem,
  IonItemSliding,
  IonItemOptions,
  IonItemOption,
  IonCard,
  IonCardHeader,
  IonCardTitle,
  IonCardContent,
  IonBadge,
  IonFab,
  IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { Router } from '@angular/router';
import {
  trashOutline,
  createOutline,
  refreshOutline,
  removeCircleOutline,
  addCircleOutline,
  swapHorizontalOutline,
  receiptOutline,
  arrowForwardOutline,
  trendingUpOutline,
  copyOutline,
  helpCircleOutline,
  scaleOutline,
  addOutline,
  arrowUp,
  arrowDown
} from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { TraspasoService } from '../../Core/services/traspaso.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoGastoModal } from '../../modals/nuevo-gasto/nuevo-gasto.modal';
import { NuevoTraspasoModal } from '../../modals/nuevo-traspaso/nuevo-traspaso.modal';
import { DiferenciabalanceModal } from '../../modals/diferencia-balance/diferencia-balance.modal';
import { NuevaCuentaModal } from '../../modals/nueva-cuenta/nueva-cuenta.modal';
import { Transaccion } from '../../Core/models';
import { TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';

type Segmento = 'gastos' | 'ingresos' | 'traspasos';
type Orden = 'fecha' | 'monto-desc' | 'monto-asc';

@Component({
  selector: 'app-movimientos',
  templateUrl: 'movimientos.page.html',
  styleUrls: ['movimientos.page.scss'],
  imports: [
    DatePipe,
    AppCurrencyPipe,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonButtons,
    IonButton,
    IonIcon,
    IonLabel,
    IonNote,
    IonSegment,
    IonSegmentButton,
    IonSearchbar,
    IonSelect,
    IonSelectOption,
    IonList,
    IonItem,
    IonItemSliding,
    IonItemOptions,
    IonItemOption,
    IonCard,
    IonCardHeader,
    IonCardTitle,
    IonCardContent,
    IonBadge,
    IonFab,
    IonFabButton,
  ],
})
export class MovimientosPage {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);
  private router = inject(Router);
  private tutorialService = inject(TutorialService);

  transaccionService = inject(TransaccionService);
  traspasoService = inject(TraspasoService);
  periodoService = inject(PeriodoService);
  cuentaService = inject(CuentaService);
  categoriaService = inject(CategoriaService);

  segmento = signal<Segmento>('gastos');
  busqueda = signal('');
  busquedaTraspaso = signal('');
  categoriaFiltro = signal('todas');
  orden = signal<Orden>('fecha');
  mostrarEliminados = signal(false);

  get categoriasGasto() { return this.categoriaService.categoriasGasto(); }
  get categoriasIngreso() { return this.categoriaService.categoriasIngreso(); }

  fabColor = computed(() => {
    if (this.segmento() === 'gastos') return 'danger';
    if (this.segmento() === 'ingresos') return 'success';
    return 'tertiary';
  });

  fabIcon = computed(() => {
    if (this.segmento() === 'gastos') return 'add-outline';
    if (this.segmento() === 'ingresos') return 'add-outline';
    return 'add-outline';
  });

  // IDs de categorías especiales que no se muestran en la lista de gastos
  private especiales = computed(() => {
    const ids = new Set<string>(['meta_ahorro', 'pago_pasivo']);
    const m = this.categoriaService.categoriaMetaAhorro()?.id;
    const p = this.categoriaService.categoriaPagoPasivo()?.id;
    if (m) ids.add(m);
    if (p) ids.add(p);
    return ids;
  });

  gastosFiltrados = computed(() => {
    const especiales = this.especiales();
    let lista = this.transaccionService.gastosCuentaActiva()
      .filter(t => !especiales.has(t.categoriaId));
    const b = this.busqueda().toLowerCase();
    if (b) lista = lista.filter((t) => t.descripcion.toLowerCase().includes(b));
    const cat = this.categoriaFiltro();
    if (cat !== 'todas') lista = lista.filter((t) => t.categoriaId === cat);
    const ord = this.orden();
    if (ord === 'monto-desc')
      lista = [...lista].sort((a, b) => b.monto - a.monto);
    else if (ord === 'monto-asc')
      lista = [...lista].sort((a, b) => a.monto - b.monto);
    return lista;
  });

  ingresosFiltrados = computed(() => {
    let lista = this.transaccionService.ingresosCuentaActiva();
    const b = this.busqueda().toLowerCase();
    if (b) lista = lista.filter((t) => t.descripcion.toLowerCase().includes(b));
    const cat = this.categoriaFiltro();
    if (cat !== 'todas') lista = lista.filter((t) => t.categoriaId === cat);
    const ord = this.orden();
    if (ord === 'monto-desc')
      lista = [...lista].sort((a, b) => b.monto - a.monto);
    else if (ord === 'monto-asc')
      lista = [...lista].sort((a, b) => a.monto - b.monto);
    return lista;
  });

  traspasosFiltrados = computed(() => {
    const b = this.busquedaTraspaso().toLowerCase();
    if (!b) return this.traspasoService.traspasos();
    return this.traspasoService.traspasos().filter((t) =>
      this.getNombreCuenta(t.cuentaOrigenId).toLowerCase().includes(b) ||
      this.getNombreCuenta(t.cuentaDestinoId).toLowerCase().includes(b) ||
      (t.nota ?? '').toLowerCase().includes(b),
    );
  });

  ionViewWillEnter(): void {
    this.mostrarEliminados.set(false);
    this.busqueda.set('');
    this.busquedaTraspaso.set('');
    this.categoriaFiltro.set('todas');
  }

  ionViewDidEnter(): void {
    window.setTimeout(() => void this.tutorialService.mostrarSiCorresponde('movimientos', [
      {
        target: '[data-tour="movement-segments"]', eyebrow: 'Movimientos · Tipos',
        title: 'Elige qué vas a registrar',
        description: 'Cambia entre gastos, ingresos y traspasos. El botón + se adapta al tipo seleccionado.',
      },
      {
        target: '[data-tour="movement-row"], [data-tour="movement-empty"]', eyebrow: 'Movimientos · Acciones',
        title: 'Edita o elimina con un gesto',
        description: 'En gastos e ingresos, desliza a la derecha para editar o copiar y a la izquierda para eliminar. En traspasos, desliza a la izquierda para eliminar.',
      },
      {
        target: '[data-tour="movement-add"]', eyebrow: 'Movimientos · Nuevo',
        title: 'Agrega un movimiento',
        description: 'Pulsa + para registrar el tipo que seleccionaste. También puedes usar el dictado de voz.',
      },
    ]), 350);
  }

  constructor() {
    addIcons({
      trashOutline,
      createOutline,
      refreshOutline,
      removeCircleOutline,
      addCircleOutline,
      swapHorizontalOutline,
      receiptOutline,
      arrowForwardOutline,
      trendingUpOutline,
      helpCircleOutline,
      copyOutline,
      scaleOutline,
      addOutline,
      arrowUp,
      arrowDown
    });
  }

  cambiarSegmento(ev: CustomEvent): void {
    this.segmento.set(ev.detail.value as Segmento);
    this.busqueda.set('');
    this.busquedaTraspaso.set('');
    this.categoriaFiltro.set('todas');
  }

  onBusqueda(ev: CustomEvent): void {
    this.busqueda.set(ev.detail.value ?? '');
  }

  onBusquedaTraspaso(ev: CustomEvent): void {
    this.busquedaTraspaso.set(ev.detail.value ?? '');
  }
  onCategoria(ev: CustomEvent): void {
    this.categoriaFiltro.set(ev.detail.value);
  }
  onOrden(ev: CustomEvent): void {
    this.orden.set(ev.detail.value);
  }
  toggleEliminados(): void {
    this.mostrarEliminados.update((v) => !v);
  }

  getCategoriaColor(t: Transaccion): string {
    if (t.tipo === 'ingreso') return '#2dd36f';
    return this.categoriaService.colorPorId(t.categoriaId);
  }

  getCategoriaGastoNombre(id: string): string {
    return this.categoriaService.nombrePorId(id);
  }

  getCategoriaIngresoNombre(id: string): string {
    return this.categoriaService.nombrePorId(id);
  }

  getNombreCuenta(id: string): string {
    return this.cuentaService.cuentas().find((c) => c.id === id)?.nombre ?? id;
  }

  async abrirNuevo(): Promise<void> {
    const seg = this.segmento();

    if (seg === 'traspasos') {
      if (this.cuentaService.cuentas().length < 2) {
        await this.guiarCreacionCuentaParaTraspaso();
        return;
      }
      const modal = await this.modalCtrl.create({
        component: NuevoTraspasoModal,
        breakpoints: [0, 0.85, 1],
        initialBreakpoint: 0.85,
      });
      await modal.present();
      const { data } = await modal.onWillDismiss();
      if (data?.guardado) await this.toast('Traspaso registrado', 'success');
      return;
    }

    const periodo = this.periodoService.periodoActivo();
    if (!periodo) {
      await this.guiarConfiguracionPeriodo();
      return;
    }
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { tipo: seg === 'gastos' ? 'gasto' : 'ingreso', periodoId: periodo.id },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
  }

  async abrirDiferenciabalance(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) {
      await this.guiarConfiguracionPeriodo();
      return;
    }
    const modal = await this.modalCtrl.create({
      component: DiferenciabalanceModal,
      componentProps: { periodoId: periodo.id },
      breakpoints: [0, 0.75, 1],
      initialBreakpoint: 0.75,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Diferencia de balance registrada', 'success');
  }

  async editar(t: Transaccion): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) {
      await this.guiarConfiguracionPeriodo();
      return;
    }
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { transaccion: t, periodoId: periodo.id },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) {
      await this.toast(t.tipo === 'gasto' ? 'Gasto actualizado' : 'Ingreso actualizado', 'success');
    }
  }

  async usarComoPlantilla(t: Transaccion): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) {
      await this.guiarConfiguracionPeriodo();
      return;
    }
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { tipo: t.tipo, periodoId: periodo.id, plantilla: t },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
  }

  async eliminar(t: Transaccion): Promise<void> {
    const label = t.tipo === 'gasto' ? 'gasto' : 'ingreso';
    const alert = await this.alertCtrl.create({
      header: `Eliminar ${label}`,
      message: `¿Seguro que deseas eliminar este ${label}?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.transaccionService.eliminar(t.id);
            await this.toast('Eliminado. Puedes recuperarlo desde la papelera.', 'dark');
          },
        },
      ],
    });
    await alert.present();
  }

  async eliminarTraspaso(id: string): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar traspaso',
      message: '¿Seguro que deseas eliminar este traspaso? Se revertirán los saldos.',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.traspasoService.eliminar(id);
            await this.toast('Traspaso eliminado', 'dark');
          },
        },
      ],
    });
    await alert.present();
  }

  async restaurar(id: string): Promise<void> {
    await this.transaccionService.restaurar(id);
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({
      message: msg,
      duration: 2000,
      color,
      position: 'top',
    });
    await t.present();
  }

  private async guiarConfiguracionPeriodo(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Configura tu balance primero',
      message: 'Para registrar gastos, ingresos o diferencias, necesitas un periodo activo. Configura cuánto dinero tienes disponible y el periodo se creará automáticamente.',
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        {
          text: 'Configurar balance',
          handler: async () => { await this.router.navigate(['/balance-inicial']); },
        },
      ],
    });
    await alert.present();
  }

  private async guiarCreacionCuentaParaTraspaso(): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Necesitas otra cuenta',
      message: 'Un traspaso mueve dinero entre dos cuentas tuyas. Crea una cuenta de destino para continuar.',
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: 'Crear cuenta', role: 'crear-cuenta' },
      ],
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    if (role !== 'crear-cuenta') return;

    const modal = await this.modalCtrl.create({
      component: NuevaCuentaModal,
      componentProps: { cuenta: null, canDismiss: true },
      breakpoints: [0, 0.95, 1],
      initialBreakpoint: 0.95,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Cuenta creada. Ya puedes hacer el traspaso.', 'success');
  }
}
