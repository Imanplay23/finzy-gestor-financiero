import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ModalController, AlertController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonSegment, IonSegmentButton, IonLabel,
  IonCard, IonCardContent, IonCardHeader, IonCardTitle,
  IonItem, IonNote, IonList, IonButton, IonIcon, IonBadge,
  IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline, calendarOutline, trophyOutline, cardOutline,
  closeCircleOutline, createOutline, checkmarkCircleOutline,
  trendingDownOutline, trendingUpOutline, walletOutline,
} from 'ionicons/icons';
import { PeriodoService } from '../../Core/services/periodo.service';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoPeriodoModal } from '../../modals/nuevo-periodo/nuevo-periodo.modal';

type Segmento = 'periodo' | 'metas' | 'pasivos';

@Component({
  selector: 'app-presupuesto',
  templateUrl: 'presupuesto.page.html',
  styleUrls: ['presupuesto.page.scss'],
  imports: [
    DatePipe, DecimalPipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonSegment, IonSegmentButton, IonLabel,
    IonCard, IonCardContent, IonCardHeader, IonCardTitle,
    IonItem, IonNote, IonList, IonButton, IonIcon, IonBadge,
    IonFab, IonFabButton,
  ],
})
export class PresupuestoPage implements OnInit {
  private modalCtrl = inject(ModalController);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  periodoService = inject(PeriodoService);
  transaccionService = inject(TransaccionService);
  cuentaService = inject(CuentaService);

  segmento = signal<Segmento>('periodo');

  porcentajeUsado = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo || periodo.presupuesto === 0) return 0;
    return Math.min(
      (this.transaccionService.totalGastadoPeriodo() / periodo.presupuesto) * 100,
      100,
    );
  });

  colorBarra = computed(() => {
    const p = this.porcentajeUsado();
    if (p >= 90) return '#eb445a';
    if (p >= 70) return '#ffc409';
    return '#2dd36f';
  });

  saldoDisponible = computed(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return 0;
    return periodo.presupuesto - this.transaccionService.totalGastadoPeriodo();
  });

  constructor() {
    addIcons({
      addOutline, calendarOutline, trophyOutline, cardOutline,
      closeCircleOutline, createOutline, checkmarkCircleOutline,
      trendingDownOutline, trendingUpOutline, walletOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    if (cuenta) {
      await this.periodoService.cargarPeriodoActivo(cuenta.id);
      await this.periodoService.cargarHistorial(cuenta.id);
      const periodo = this.periodoService.periodoActivo();
      if (periodo) this.transaccionService.iniciar(periodo.id);
    }
  }

  cambiarSegmento(ev: CustomEvent): void {
    this.segmento.set(ev.detail.value as Segmento);
  }

  async abrirNuevoPeriodo(): Promise<void> {
    const cuenta = this.cuentaService.cuentaActiva();
    if (!cuenta) return;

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

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({
      message: msg, duration: 2000, color, position: 'top',
    });
    await t.present();
  }
}
