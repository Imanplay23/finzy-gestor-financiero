import { Component, inject, computed, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ChartComponent } from 'ng-apexcharts';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
  IonSegment, IonSegmentButton, IonLabel,
  SegmentValue,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  barChartOutline, walletOutline, trendingUpOutline, cashOutline,
  pieChartOutline, trophyOutline, sparklesOutline, globeOutline,
  arrowUpOutline, arrowDownOutline,
} from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { PeriodoService } from '../../Core/services/periodo.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { ThemeService } from '../../Core/services/theme.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';

@Component({
  standalone: true,
  selector: 'app-estadisticas',
  templateUrl: 'estadisticas.page.html',
  styleUrls: ['estadisticas.page.scss'],
  imports: [
    DecimalPipe, AppCurrencyPipe, ChartComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    IonSegment, IonSegmentButton, IonLabel,
  ],
})
export class EstadisticasPage {
  transaccionService = inject(TransaccionService);
  periodoService = inject(PeriodoService);
  categoriaService = inject(CategoriaService);
  cuentaService = inject(CuentaService);
  authService = inject(AuthService);
  themeService = inject(ThemeService);

  segmento = signal< SegmentValue| undefined | 'cuenta' | 'general'>('cuenta');

  cambiarSegmento(ev: Event): void {
    const val = (ev as CustomEvent).detail.value as 'cuenta' | 'general';
    this.segmento.set(val);
  }

  // ── Esta cuenta ──────────────────────────────────────────────────────────

  saldoDisponible = computed<number | null>(() => {
    const periodo = this.periodoService.periodoActivo();
    if (!periodo) return null;
    return periodo.presupuesto
      + this.transaccionService.totalIngresadoPeriodo()
      - this.transaccionService.totalGastadoPeriodo();
  });

  /** Gastos reales (excluye aportes a metas y abonos a pasivos) */
  gastosReales = computed(() =>
    this.transaccionService.gastosPeriodoActivo().filter((t) => !t.refTipo)
  );

  gastosRealesPorCategoria = computed(() => {
    const mapa: Record<string, number> = {};
    for (const t of this.gastosReales()) {
      mapa[t.categoriaId] = (mapa[t.categoriaId] ?? 0) + t.monto;
    }
    const total = this.gastosReales().reduce((a, t) => a + t.monto, 0);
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

  mayoresGastos = computed(() => this.gastosRealesPorCategoria().slice(0, 5));

  private static readonly PALETA_AHORROS = [
    '#50C878', '#4A90D9', '#FFA94D', '#B983FF',
    '#FF6B9D', '#38BDF8', '#FBBF24', '#34D399',
  ];

  /** Aportes a metas y abonos a pasivos en el periodo actual, agrupados por meta/pasivo */
  ahorrosAbonosAgrupado = computed(() => {
    const transacciones = this.transaccionService.gastosPeriodoActivo()
      .filter((t) => t.refTipo);
    const mapa: Record<string, { nombre: string; monto: number; tipo: 'meta' | 'pasivo' }> = {};
    for (const t of transacciones) {
      const key = t.refId ?? t.categoriaId;
      const label = t.refTipo === 'meta' ? 'Meta de ahorro' : 'Abono a pasivo';
      mapa[key] = {
        nombre: t.descripcion || label,
        monto: (mapa[key]?.monto ?? 0) + t.monto,
        tipo: t.refTipo!,
      };
    }
    return Object.values(mapa)
      .sort((a, b) => b.monto - a.monto)
      .map((item, i) => ({ ...item, color: EstadisticasPage.PALETA_AHORROS[i % EstadisticasPage.PALETA_AHORROS.length] }));
  });

  ahorrosAbonos = computed(() => this.ahorrosAbonosAgrupado().slice(0, 5));

  totalAhorrosAbonos = computed(() =>
    this.ahorrosAbonosAgrupado().reduce((a, x) => a + x.monto, 0)
  );

  // La leyenda presenta las categorías; dejamos los segmentos limpios para
  // evitar que sus porcentajes se amontonen con la dona en pantallas pequeñas.
  chartOptions = computed(() => {
    const oscuro = this.themeService.darkMode();
    const items = this.gastosRealesPorCategoria();
    return {
      series: items.map((c) => c.monto),
      chart: {
        type: 'donut' as const,
        height: 280,
        background: 'transparent',
        animations: { enabled: true },
      },
      labels: items.map((c) => c.nombre),
      tooltip: { y: { formatter: (valor: number) => this.formatearMonto(valor) } },
      colors: items.map((c) => c.color),
      legend: {
        position: 'bottom' as const,
        fontSize: '11px',
        labels: { colors: oscuro ? '#a8a8a8' : '#555555' },
        markers: { size: 8 },
        itemMargin: { horizontal: 6, vertical: 2 },
      },
      dataLabels: {
        enabled: false,
      },
      plotOptions: {
        pie: {
          donut: {
            size: '52%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total',
                color: oscuro ? '#fff' : '#1a1a1a',
                formatter: (w: any) => this.formatearMonto(
                  w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0),
                ),
              },
            },
          },
        },
      },
      stroke: { show: false },
      theme: { mode: oscuro ? ('dark' as const) : ('light' as const) },
    };
  });

  // Donut para ahorros y abonos con la misma separación y legibilidad.
  ahorrosAbonosChartOptions = computed(() => {
    const oscuro = this.themeService.darkMode();
    const items = this.ahorrosAbonosAgrupado();
    return {
      series: items.map((c) => c.monto),
      chart: {
        type: 'donut' as const,
        height: 280,
        background: 'transparent',
        animations: { enabled: true },
      },
      labels: items.map((c) => c.nombre),
      tooltip: { y: { formatter: (valor: number) => this.formatearMonto(valor) } },
      colors: items.map((c) => c.color),
      legend: {
        position: 'bottom' as const,
        fontSize: '11px',
        labels: { colors: oscuro ? '#a8a8a8' : '#555555' },
        markers: { size: 8 },
        itemMargin: { horizontal: 6, vertical: 2 },
      },
      dataLabels: {
        enabled: false,
      },
      plotOptions: {
        pie: {
          donut: {
            size: '52%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total',
                color: oscuro ? '#fff' : '#1a1a1a',
                formatter: (w: any) => this.formatearMonto(
                  w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0),
                ),
              },
            },
          },
        },
      },
      stroke: { show: false },
      theme: { mode: oscuro ? ('dark' as const) : ('light' as const) },
    };
  });

  // ── General ──────────────────────────────────────────────────────────────

  /** Suma de saldos de todas las cuentas */
  saldoTotal = computed(() =>
    this.cuentaService.cuentas().reduce((a, c) => a + c.saldo, 0)
  );

  /** Periodos cerrados ordenados cronológicamente para la gráfica */
  historialCronologico = computed(() =>
    [...this.periodoService.historial()].sort(
      (a, b) => new Date(a.fechaInicio).getTime() - new Date(b.fechaInicio).getTime()
    ).slice(-12)
  );

  totalHistorialGastado = computed(() =>
    this.historialCronologico().reduce((a, p) => a + (p.totalGastado ?? 0), 0)
  );

  totalHistorialIngresado = computed(() =>
    this.historialCronologico().reduce((a, p) => a + (p.totalIngresado ?? 0), 0)
  );

  barChartOptions = computed(() => {
    const oscuro = this.themeService.darkMode();
    const periodos = this.historialCronologico();
    const labels = periodos.map((p) => this.formatMes(p.fechaInicio));
    const gastados = periodos.map((p) => p.totalGastado ?? 0);
    const ingresados = periodos.map((p) => p.totalIngresado ?? 0);

    return {
      series: [
        { name: 'Gastos', data: gastados },
        { name: 'Ingresos', data: ingresados },
      ],
      chart: {
        type: 'bar' as const,
        height: 260,
        background: 'transparent',
        toolbar: { show: false },
      },
      colors: ['#FF6B6B', '#50C878'],
      xaxis: {
        categories: labels,
        labels: {
          style: { colors: oscuro ? '#a8a8a8' : '#555555', fontSize: '11px' },
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { colors: oscuro ? '#a8a8a8' : '#555555', fontSize: '11px' },
          formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}K` : `${v}`),
        },
      },
      plotOptions: {
        bar: { borderRadius: 6, columnWidth: '60%' },
      },
      dataLabels: { enabled: false },
      legend: {
        position: 'top' as const,
        labels: { colors: oscuro ? '#a8a8a8' : '#555555' },
      },
      grid: {
        borderColor: oscuro ? '#333' : '#e0e0e0',
        strokeDashArray: 4,
      },
      stroke: { show: false },
      theme: { mode: oscuro ? ('dark' as const) : ('light' as const) },
    };
  });

  constructor() {
    addIcons({
      barChartOutline, walletOutline, trendingUpOutline, cashOutline,
      pieChartOutline, trophyOutline, sparklesOutline, globeOutline,
      arrowUpOutline, arrowDownOutline,
    });
  }

  private formatMes(fechaInicio: string): string {
    const d = new Date(fechaInicio);
    return d.toLocaleDateString('es-DO', { month: 'short', year: '2-digit' });
  }

  private formatearMonto(valor: number): string {
    const divisa = this.cuentaService.cuentaActiva()?.divisa
      ?? this.authService.usuario()?.divisa
      ?? 'DOP';
    return new Intl.NumberFormat('es-DO', {
      style: 'currency',
      currency: divisa,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(valor);
  }
}
