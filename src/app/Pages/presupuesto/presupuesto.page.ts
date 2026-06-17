import { Component, inject, signal, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonSegment, IonSegmentButton, IonLabel,
  IonCard, IonCardContent, IonCardHeader, IonCardTitle,
  IonItem, IonNote, IonList, IonButton, IonIcon, IonBadge,
  IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { addOutline, checkmarkCircleOutline, alertCircleOutline, calendarOutline, trophyOutline, cardOutline } from 'ionicons/icons';
import { PeriodoService } from '../../Core/services/periodo.service';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';

type Segmento = 'periodo' | 'metas' | 'pasivos';

@Component({
  selector: 'app-presupuesto',
  templateUrl: 'presupuesto.page.html',
  styleUrls: ['presupuesto.page.scss'],
  imports: [
    DatePipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonSegment, IonSegmentButton, IonLabel,
    IonCard, IonCardContent, IonCardHeader, IonCardTitle,
    IonItem, IonNote, IonList, IonButton, IonIcon, IonBadge,
    IonFab, IonFabButton,
  ],
})
export class PresupuestoPage implements OnInit {
  periodoService = inject(PeriodoService);
  transaccionService = inject(TransaccionService);
  cuentaService = inject(CuentaService);

  segmento = signal<Segmento>('periodo');

  constructor() {
    addIcons({ addOutline, checkmarkCircleOutline, alertCircleOutline, calendarOutline, trophyOutline, cardOutline });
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
}
