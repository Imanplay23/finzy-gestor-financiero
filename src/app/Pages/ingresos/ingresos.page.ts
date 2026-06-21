import { Component, inject, signal, computed, OnInit, OnDestroy } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonBackButton, IonIcon, IonLabel, IonNote,
  IonSearchbar, IonSelect, IonSelectOption,
  IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
  IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { trashOutline, createOutline, addOutline, trendingUpOutline } from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoGastoModal } from '../../modals/nuevo-gasto/nuevo-gasto.modal';
import { CATEGORIAS_INGRESO, Transaccion } from '../../Core/models';

type Orden = 'fecha' | 'monto-desc' | 'monto-asc';

@Component({
  selector: 'app-ingresos',
  templateUrl: 'ingresos.page.html',
  styleUrls: ['ingresos.page.scss'],
  imports: [
    DatePipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonBackButton, IonIcon, IonLabel, IonNote,
    IonSearchbar, IonSelect, IonSelectOption,
    IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
    IonFab, IonFabButton,
  ],
})
export class IngresosPage implements OnInit, OnDestroy {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);

  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);

  busqueda = signal('');
  categoriaFiltro = signal('todas');
  orden = signal<Orden>('fecha');

  readonly categorias = CATEGORIAS_INGRESO;

  ingresosFiltrados = computed(() => {
    let lista = this.transaccionService.ingresosCuentaActiva();
    const b = this.busqueda().toLowerCase();
    if (b) lista = lista.filter((t) => t.descripcion.toLowerCase().includes(b));
    const cat = this.categoriaFiltro();
    if (cat !== 'todas') lista = lista.filter((t) => t.categoriaId === cat);
    const ord = this.orden();
    if (ord === 'monto-desc') lista = [...lista].sort((a, b) => b.monto - a.monto);
    else if (ord === 'monto-asc') lista = [...lista].sort((a, b) => a.monto - b.monto);
    return lista;
  });

  constructor() {
    addIcons({ trashOutline, createOutline, addOutline, trendingUpOutline });
  }

  ngOnInit(): void {
    const periodo = this.periodoService.periodoActivo();
    if (periodo) this.transaccionService.iniciar(periodo.id);
  }

  ngOnDestroy(): void {
    this.transaccionService.detener();
  }

  onBusqueda(ev: CustomEvent): void { this.busqueda.set(ev.detail.value ?? ''); }
  onCategoria(ev: CustomEvent): void { this.categoriaFiltro.set(ev.detail.value); }
  onOrden(ev: CustomEvent): void { this.orden.set(ev.detail.value); }

  getCategoriaIngresoNombre(id: string): string {
    return CATEGORIAS_INGRESO.find((c) => c.id === id)?.nombre ?? id;
  }

  async abrirNuevo(): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) {
      await this.toast('Crea un periodo activo primero.', 'warning');
      return;
    }
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { tipo: 'ingreso', periodoId: periodo.id },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
  }

  async editar(t: Transaccion): Promise<void> {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return;
    const modal = await this.modalCtrl.create({
      component: NuevoGastoModal,
      componentProps: { transaccion: t, periodoId: periodo.id },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
  }

  async eliminar(id: string): Promise<void> {
    await this.transaccionService.eliminar(id);
    await this.toast('Ingreso eliminado.', 'dark');
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({ message: msg, duration: 2000, color, position: 'top' });
    await t.present();
  }
}
