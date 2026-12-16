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
  barChartOutline, walletOutline, trendingUpOutline, trendingDownOutline, cashOutline,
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
import { TutorialService } from '../../shared/onboarding-tutorial/tutorial.service';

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
  private tutorialService = inject(TutorialService);

  segmento = signal< SegmentValue| undefined | 'cuenta' | 'general'>('cuenta');

  cambiarSegmento(ev: Event): void {
    const val = (ev as CustomEvent).detail.value as 'cuenta' | 'general';
    this.segmento.set(val);
  }

  ionViewDidEnter(): void {
    window.setTimeout(() => void this.tutorialService.mostrarSiCorresponde('estadisticas', [
      {
        target: '[data-tour="stats-tabs"]', eyebrow: 'Estadísticas',
        title: 'Explora tus reportes',
        description: 'Consulta los datos de la cuenta activa o cambia a General para comparar tus cuentas.',
      },
      {
        target: '[data-tour="stats-summary"]', eyebrow: 'Estadísticas · Resumen',
        title: 'Lee tus números',
        description: 'El resumen y los gráficos se actualizan con los movimientos y el periodo seleccionado.',
      },
    ]), 350);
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

  private static readonly PALETA_AHORROS_CLARA = [
    '#0B2545', '#806414', '#365F89', '#A9871F', '#52779C', '#C9A227', '#244365', '#B8862A',
  ];
  private static readonly PALETA_AHORROS_OSCURA = [
    '#9FC4E8', '#E0BF56', '#82A4C6', '#D4B64E', '#B1C8DF', '#C9A947', '#7196B8', '#E7CE77',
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
      .map((item, i) => ({ ...item, color: this.themeService.darkMode()
        ? EstadisticasPage.PALETA_AHORROS_OSCURA[i % EstadisticasPage.PALETA_AHORROS_OSCURA.length]
        : EstadisticasPage.PALETA_AHORROS_CLARA[i % EstadisticasPage.PALETA_AHORROS_CLARA.length] }));
  });

  ahorrosAbonos = computed(() => this.ahorrosAbonosAgrupado().slice(0, 5));

  totalAhorrosAbonos = computed(() =>
    this.ahorrosAbonosAgrupado().reduce((a, x) => a + x.monto, 0)
  );

  gastoOperativoTotal = computed(() => this.gastosReales().reduce((total, item) => total + item.monto, 0));

  // La leyenda presenta las categorías; dejamos los segmentos limpios para
  // evitar que sus porcentajes se amontonen con la dona en pantallas pequeñas.
  chartOptions = computed(() => {
    const oscuro = this.themeService.darkMode();
    const items = this.gastosRealesPorCategoria();
    return {
      series: items.map((c) => c.monto),
      chart: {
        type: 'donut' as const,
        height: 360,
        background: 'transparent',
        animations: { enabled: true },
      },
      labels: items.map((c) => c.nombre),
      tooltip: { y: { formatter: (valor: number) => this.formatearMonto(valor) } },
      colors: items.map((c) => c.color),
      legend: {
        position: 'bottom' as const,
        fontSize: '12px',
        labels: { colors: oscuro ? '#a8a8a8' : '#555555' },
        markers: { size: 9 },
        itemMargin: { horizontal: 6, vertical: 2 },
      },
      dataLabels: {
        enabled: false,
      },
      plotOptions: {
        pie: {
          donut: {
            size: '64%',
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
        height: 360,
        background: 'transparent',
        animations: { enabled: true },
      },
      labels: items.map((c) => c.nombre),
      tooltip: { y: { formatter: (valor: number) => this.formatearMonto(valor) } },
      colors: items.map((c) => c.color),
      legend: {
        position: 'bottom' as const,
        fontSize: '12px',
        labels: { colors: oscuro ? '#a8a8a8' : '#555555' },
        markers: { size: 9 },
        itemMargin: { horizontal: 6, vertical: 2 },
      },
      dataLabels: {
        enabled: false,
      },
      plotOptions: {
        pie: {
          donut: {
            size: '64%',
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

  /** No suma divisas distintas: las presenta por separado para evitar balances engañosos. */
  saldosPorDivisa = computed(() => {
    const saldos = new Map<string, number>();
    for (const cuenta of this.cuentaService.cuentas()) {
      const divisa = cuenta.divisa || 'DOP';
      saldos.set(divisa, (saldos.get(divisa) ?? 0) + cuenta.saldo);
    }
    return [...saldos.entries()].map(([divisa, saldo]) => ({ divisa, saldo }));
  });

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

  netoHistorial = computed(() => this.totalHistorialIngresado() - this.totalHistorialGastado());
  promedioGastoHistorico = computed(() => this.historialCronologico().length
    ? this.totalHistorialGastado() / this.historialCronologico().length : 0);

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
      colors: oscuro ? ['#E1848D', '#E0BF56'] : ['#B74A55', '#806414'],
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
      tooltip: { y: { formatter: (valor: number) => this.formatearMonto(valor) } },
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
      barChartOutline, walletOutline, trendingUpOutline, trendingDownOutline, cashOutline,
      pieChartOutline, trophyOutline, sparklesOutline, globeOutline,
      arrowUpOutline, arrowDownOutline,
    });
  }

  private formatMes(fechaInicio: string): string {
    const d = new Date(`${fechaInicio.slice(0, 10)}T12:00:00`);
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
