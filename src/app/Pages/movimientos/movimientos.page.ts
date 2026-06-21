import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonLabel, IonNote,
  IonSegment, IonSegmentButton,
  IonSearchbar, IonSelect, IonSelectOption,
  IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonBadge,
  IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  trashOutline, createOutline, refreshOutline, addOutline,
  swapHorizontalOutline, receiptOutline,
} from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoGastoModal } from '../../modals/nuevo-gasto/nuevo-gasto.modal';
import { CATEGORIAS_GASTO, CATEGORIAS_INGRESO, Transaccion } from '../../Core/models';

type Segmento = 'gastos' | 'ingresos' | 'traspasos';
type Orden = 'fecha' | 'monto-desc' | 'monto-asc';

@Component({
  selector: 'app-movimientos',
  templateUrl: 'movimientos.page.html',
  styleUrls: ['movimientos.page.scss'],
  imports: [
    DatePipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonIcon, IonLabel, IonNote,
    IonSegment, IonSegmentButton,
    IonSearchbar, IonSelect, IonSelectOption,
    IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonBadge,
    IonFab, IonFabButton,
  ],
})
export class MovimientosPage implements OnInit, OnDestroy {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);

  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);
  cuentaService = inject(CuentaService);

  segmento = signal<Segmento>('gastos');
  busqueda = signal('');
  categoriaFiltro = signal('todas');
  orden = signal<Orden>('fecha');
  mostrarEliminados = signal(false);

  categoriasGasto = CATEGORIAS_GASTO;
  categoriasIngreso = CATEGORIAS_INGRESO;

  movimientosFiltrados = computed(() => {
    if (this.segmento() === 'traspasos') return [];

    const lista = this.segmento() === 'gastos'
      ? this.transaccionService.gastosCuentaActiva()
      : this.transaccionService.ingresosCuentaActiva();

    const q = this.busqueda().toLowerCase();
    const cat = this.categoriaFiltro();

    let resultado = lista.filter((t) => {
      const matchQ = !q || t.descripcion.toLowerCase().includes(q);
      const matchCat = cat === 'todas' || t.categoriaId === cat;
      return matchQ && matchCat;
    });

    if (this.orden() === 'monto-desc') resultado = [...resultado].sort((a, b) => b.monto - a.monto);
    else if (this.orden() === 'monto-asc') resultado = [...resultado].sort((a, b) => a.monto - b.monto);

    return resultado;
  });

  constructor() {
    addIcons({ trashOutline, createOutline, refreshOutline, addOutline, swapHorizontalOutline, receiptOutline });
  }

  async ngOnInit(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (periodo) this.transaccionService.iniciar(periodo.id);
  }

  ngOnDestroy(): void {
    this.transaccionService.detener();
  }

  cambiarSegmento(ev: CustomEvent): void {
    this.segmento.set(ev.detail.value as Segmento);
    this.busqueda.set('');
    this.categoriaFiltro.set('todas');
  }

  onBusqueda(ev: CustomEvent): void {
    this.busqueda.set(ev.detail.value ?? '');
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

  getCategoriaColor(id: string): string {
    return CATEGORIAS_GASTO.find((c) => c.id === id)?.color ?? '#9966FF';
  }

  getCategoriaGastoNombre(id: string): string {
    return CATEGORIAS_GASTO.find((c) => c.id === id)?.nombre ?? id;
  }

  getCategoriaIngresoNombre(id: string): string {
    return CATEGORIAS_INGRESO.find((c) => c.id === id)?.nombre ?? id;
  }

  async abrirNuevo(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { periodoId: periodo.id, tipoInicial: this.segmento() },
    });
    await modal.present();
  }

  async editar(t: Transaccion): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { gasto: t, periodoId: periodo.id },
    });
    await modal.present();
  }

  async eliminar(id: string): Promise<void> {
    await this.transaccionService.eliminar(id);
    const toast = await this.toastCtrl.create({
      message: 'Eliminado. Puedes recuperarlo desde la papelera.',
      duration: 2500,
      color: 'dark',
      position: 'bottom',
    });
    await toast.present();
  }

  async restaurar(id: string): Promise<void> {
    await this.transaccionService.restaurar(id);
  }
}
