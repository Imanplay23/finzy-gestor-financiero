import { Component, Input, OnInit, inject, signal, computed } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ChartComponent } from 'ng-apexcharts';
import {
  ModalController,
  IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
  IonButtons, IonButton,
  IonCard, IonCardHeader, IonCardTitle, IonCardContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  closeOutline, walletOutline, trendingUpOutline, cashOutline,
  pieChartOutline, trophyOutline, sparklesOutline, arrowUpOutline,
} from 'ionicons/icons';
import {
  Firestore, collection, query, where, getDocs,
} from '@angular/fire/firestore';
import { AuthService } from '../../Core/services/auth.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { ThemeService } from '../../Core/services/theme.service';
import { GuestStorageService } from '../../Core/services/guest-storage.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { Periodo, Transaccion } from '../../Core/models';
import { FechaDominicanaPipe } from "../../Core/pipes/date.pipe";

interface CatEntry {
  id: string;
  nombre: string;
  color: string;
  monto: number;
  porcentaje: number;
}

interface AhorroEntry {
  nombre: string;
  monto: number;
  tipo: 'meta' | 'pasivo';
}

@Component({
  selector: 'app-detalle-periodo-modal',
  templateUrl: 'detalle-periodo.modal.html',
  styleUrls: ['detalle-periodo.modal.scss'],
  standalone: true,
  imports: [
    DatePipe, DecimalPipe, AppCurrencyPipe, ChartComponent,
    IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
    IonButtons, IonButton,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent,
    FechaDominicanaPipe
],
})
export class DetallePeriodoModal implements OnInit {
  @Input() periodo!: Periodo;

  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private categoriaService = inject(CategoriaService);
  private guestStorage = inject(GuestStorageService);
  themeService = inject(ThemeService);
  private modalCtrl = inject(ModalController);

  readonly cargando = signal(true);
  readonly transacciones = signal<Transaccion[]>([]);

  readonly saldoDisponible = computed(() => {
    const gastos = this.transacciones().filter((t) => t.tipo === 'gasto' && !t.refTipo);
    const ingresos = this.transacciones().filter((t) => t.tipo === 'ingreso');
    const totalGastos = gastos.reduce((a, t) => a + t.monto, 0);
    const totalIngresos = ingresos.reduce((a, t) => a + t.monto, 0);
    return (this.periodo.presupuesto ?? 0) + totalIngresos - totalGastos;
  });

  readonly totalGastado = computed(() =>
    this.transacciones()
      .filter((t) => t.tipo === 'gasto' && !t.refTipo)
      .reduce((a, t) => a + t.monto, 0)
  );

  readonly totalIngresado = computed(() =>
    this.transacciones()
      .filter((t) => t.tipo === 'ingreso')
      .reduce((a, t) => a + t.monto, 0)
  );

  readonly gastosPorCategoria = computed<CatEntry[]>(() => {
    const gastos = this.transacciones().filter((t) => t.tipo === 'gasto' && !t.refTipo);
    const total = gastos.reduce((a, t) => a + t.monto, 0);
    const mapa: Record<string, number> = {};
    for (const t of gastos) {
      mapa[t.categoriaId] = (mapa[t.categoriaId] ?? 0) + t.monto;
    }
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

  readonly mayoresGastos = computed(() => this.gastosPorCategoria().slice(0, 5));

  readonly ahorrosAbonos = computed<AhorroEntry[]>(() => {
    const aportes = this.transacciones().filter((t) => t.tipo === 'gasto' && t.refTipo);
    const mapa: Record<string, AhorroEntry> = {};
    for (const t of aportes) {
      const key = t.refId ?? t.categoriaId;
      mapa[key] = {
        nombre: t.descripcion || (t.refTipo === 'meta' ? 'Meta de ahorro' : 'Abono a pasivo'),
        monto: (mapa[key]?.monto ?? 0) + t.monto,
        tipo: t.refTipo!,
      };
    }
    return Object.values(mapa).sort((a, b) => b.monto - a.monto);
  });

  readonly totalAhorros = computed(() =>
    this.ahorrosAbonos().reduce((a, x) => a + x.monto, 0)
  );

  readonly chartOptions = computed(() => {
    const oscuro = this.themeService.darkMode();
    const items = this.gastosPorCategoria();
    return {
      series: items.map((c) => c.monto),
      chart: { type: 'donut' as const, height: 260, background: 'transparent', animations: { enabled: false } },
      labels: items.map((c) => c.nombre),
      colors: items.map((c) => c.color),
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
                show: true, label: 'Total',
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
      closeOutline, walletOutline, trendingUpOutline, cashOutline,
      pieChartOutline, trophyOutline, sparklesOutline, arrowUpOutline,
    });
  }

  async ngOnInit(): Promise<void> {
    await this.cargarTransacciones();
  }

  cerrar(): void {
    this.modalCtrl.dismiss();
  }

  private async cargarTransacciones(): Promise<void> {
    this.cargando.set(true);
    try {
      if (this.authService.esInvitado()) {
        const todas = this.guestStorage.getAll<Transaccion>('transacciones');
        this.transacciones.set(
          todas.filter((t) => t.periodoId === this.periodo.id && !t.eliminado)
        );
      } else {
        const uid = this.authService.uid!;
        const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
        const q = query(ref, where('periodoId', '==', this.periodo.id));
        const snap = await getDocs(q);
        const todas = snap.docs.map((d) => ({ ...d.data(), id: d.id } as Transaccion));
        this.transacciones.set(todas.filter((t) => !t.eliminado));
      }
    } finally {
      this.cargando.set(false);
    }
  }
}
