import { Component, inject, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  barChartOutline, walletOutline, trendingUpOutline, cashOutline,
  pieChartOutline, trophyOutline,
} from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';

@Component({
  selector: 'app-estadisticas',
  templateUrl: 'estadisticas.page.html',
  styleUrls: ['estadisticas.page.scss'],
  imports: [
    DecimalPipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  ],
})
export class EstadisticasPage {
  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);
  categoriaService = inject(CategoriaService);

  saldoDisponible = computed<number | null>(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return null;
    return periodo.presupuesto
      + this.transaccionService.totalIngresadoPeriodo()
      - this.transaccionService.totalGastadoPeriodo();
  });

  gastosPorCategoria = computed(() => {
    const mapa = this.transaccionService.gastosPorCategoria();
    const total = this.transaccionService.totalGastadoPeriodo();
    return Object.entries(mapa)
      .map(([id, monto]) => ({
        id,
        nombre: this.categoriaService.nombrePorId(id),
        color: this.categoriaService.colorPorId(id),
        monto,
        porcentaje: total > 0 ? (monto / total) * 100 : 0,
      }))
      .sort((a, b) => b.monto - a.monto);
  });

  mayoresGastos = computed(() => this.gastosPorCategoria().slice(0, 5));

  constructor() {
    addIcons({
      barChartOutline, walletOutline, trendingUpOutline, cashOutline,
      pieChartOutline, trophyOutline,
    });
  }
}
