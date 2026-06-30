import { Component, inject, computed } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';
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
import { ThemeService } from '../../Core/services/theme.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';

@Component({
  standalone: true,
  selector: 'app-estadisticas',
  templateUrl: 'estadisticas.page.html',
  styleUrls: ['estadisticas.page.scss'],
  imports: [
    DecimalPipe, AppCurrencyPipe, NgApexchartsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  ],
})
export class EstadisticasPage {
  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);
  categoriaService = inject(CategoriaService);
  themeService = inject(ThemeService);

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

  chartSeries = computed(() => this.gastosPorCategoria().map((c) => c.monto));
  chartLabels = computed(() => this.gastosPorCategoria().map((c) => c.nombre));
  chartColors = computed(() => this.gastosPorCategoria().map((c) => c.color));

  chartOptions = computed(() => {
    const oscuro = this.themeService.darkMode();
    return {
      series: this.chartSeries(),
      chart: {
        type: 'donut' as const,
        height: 280,
        background: 'transparent',
        animations: { enabled: true },
      },
      labels: this.chartLabels(),
      colors: this.chartColors(),
      legend: {
        position: 'bottom' as const,
        labels: { colors: oscuro ? '#a8a8a8' : '#555555' },
        markers: { size: 9 },
        itemMargin: { horizontal: 8, vertical: 4 },
      },
      dataLabels: { enabled: false },
      plotOptions: {
        pie: {
          donut: {
            size: '62%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total',
                color: oscuro ? '#fff' : '#1a1a1a',
                formatter: (w: any) =>
                  w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0).toFixed(0),
              },
            },
          },
        },
      },
      stroke: { show: false },
      theme: { mode: oscuro ? ('dark' as const) : ('light' as const) },
    };
  });

  constructor() {
    addIcons({
      barChartOutline, walletOutline, trendingUpOutline, cashOutline,
      pieChartOutline, trophyOutline,
    });
  }
}
