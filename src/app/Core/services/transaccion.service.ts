import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, setDoc, updateDoc, query, where, orderBy,
  getDocs, writeBatch,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Transaccion } from '../models';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';
import { GuestStorageService } from './guest-storage.service';
import { CategoriaService } from './categoria.service';

const MAX_ELIMINADOS = 20;
const round = (n: number) => Math.round(n * 100) / 100;

@Injectable({ providedIn: 'root' })
export class TransaccionService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);
  private guestStorage = inject(GuestStorageService);
  private categoriaService = inject(CategoriaService);

  private _transacciones = signal<Transaccion[]>([]);
  private _eliminados = signal<Transaccion[]>([]);
  private _abonosPasivos = signal<Transaccion[]>([]);

  readonly transacciones = this._transacciones.asReadonly();
  readonly eliminados = this._eliminados.asReadonly();

  /** Abonos a pasivos de TODAS las cuentas y periodos del usuario (los pasivos son globales). */
  readonly abonosPasivos = this._abonosPasivos.asReadonly();

  readonly gastosCuentaActiva = computed(() => {
    const cuentaId = this.cuentaService.cuentaActiva()?.id;
    return this._transacciones().filter(
      (t) => t.tipo === 'gasto' && t.cuentaId === cuentaId && !t.eliminado
    );
  });

  readonly ingresosCuentaActiva = computed(() => {
    const cuentaId = this.cuentaService.cuentaActiva()?.id;
    return this._transacciones().filter(
      (t) => t.tipo === 'ingreso' && t.cuentaId === cuentaId && !t.eliminado
    );
  });

  readonly gastosPeriodoActivo = computed(() => this.gastosCuentaActiva());

  readonly totalGastadoPeriodo = computed(() =>
    this.gastosPeriodoActivo().reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalGastadoOperativo = computed(() =>
    this.gastosPeriodoActivo().filter(t => !t.refTipo).reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalAbonadoPasivos = computed(() =>
    this.gastosPeriodoActivo().filter(t => t.refTipo === 'pasivo').reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalAportadoMetas = computed(() =>
    this.gastosPeriodoActivo().filter(t => t.refTipo === 'meta').reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalIngresadoPeriodo = computed(() =>
    this.ingresosCuentaActiva().reduce((acc, t) => acc + t.monto, 0)
  );

  readonly gastosPorCategoria = computed(() => {
    const mapa: Record<string, number> = {};
    for (const t of this.gastosPeriodoActivo()) {
      mapa[t.categoriaId] = (mapa[t.categoriaId] ?? 0) + t.monto;
    }
    return mapa;
  });

  /** Categorías comparables con límites: no cuenta aportes a metas ni abonos. */
  readonly gastosOperativosPorCategoria = computed(() => {
    const mapa: Record<string, number> = {};
    for (const t of this.gastosPeriodoActivo()) {
      if (t.refTipo) continue;
      mapa[t.categoriaId] = (mapa[t.categoriaId] ?? 0) + t.monto;
    }
    return mapa;
  });

  readonly totalTodasCuentas = computed(() =>
    this._transacciones()
      .filter((t) => t.tipo === 'gasto' && !t.eliminado)
      .reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalPorCuenta = computed(() => {
    const mapa: Record<string, number> = {};
    this._transacciones()
      .filter((t) => t.tipo === 'gasto' && !t.eliminado)
      .forEach((t) => { mapa[t.cuentaId] = (mapa[t.cuentaId] ?? 0) + t.monto; });
    return mapa;
  });

  private sub?: Subscription;
  private subAbonosPasivos?: Subscription;
  private periodoIdActual: string | null = null;

  /** Los abonos a pasivos son globales — se cargan una sola vez para el usuario completo. */
  iniciarAbonosPasivos(): void {
    if (this.authService.esInvitado()) {
      this.refrescarAbonosPasivosLocal();
      return;
    }

    this.subAbonosPasivos?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    const q = query(ref, where('refTipo', '==', 'pasivo'));
    this.subAbonosPasivos = collectionData(q, { idField: 'id' }).subscribe((data) => {
      const todas = (data as Transaccion[]).filter((t) => !t.eliminado);
      todas.sort((a, b) => b.creadoEn - a.creadoEn);
      this._abonosPasivos.set(todas);
    });
  }

  detenerAbonosPasivos(): void {
    this.subAbonosPasivos?.unsubscribe();
    this.subAbonosPasivos = undefined;
    this._abonosPasivos.set([]);
  }

  private refrescarAbonosPasivosLocal(): void {
    const todas = this.guestStorage.getAll<Transaccion>('transacciones')
      .filter((t) => !t.eliminado && t.refTipo === 'pasivo')
      .sort((a, b) => b.creadoEn - a.creadoEn);
    this._abonosPasivos.set(todas);
  }

  iniciar(periodoId: string): void {
    this.periodoIdActual = periodoId;

    if (this.authService.esInvitado()) {
      this.refrescarLocal(periodoId);
      return;
    }

    this.sub?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    const q = query(ref,
      where('periodoId', '==', periodoId),
      orderBy('creadoEn', 'desc'),
    );

    this.sub = collectionData(q, { idField: 'id' }).subscribe((data) => {
      const todas = data as Transaccion[];
      this._transacciones.set(todas.filter((t) => !t.eliminado));
      this._eliminados.set(todas.filter((t) => t.eliminado).slice(0, MAX_ELIMINADOS));
    });
  }

  detener(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    this.periodoIdActual = null;
    this._transacciones.set([]);
    this._eliminados.set([]);
  }

  async agregar(datos: Omit<Transaccion, 'id' | 'uid' | 'cuentaId' | 'creadoEn' | 'eliminado'>): Promise<string> {
    const cuentaId = this.cuentaService.cuentaActiva()!.id;

    if (this.authService.esInvitado()) {
      const nueva: Omit<Transaccion, 'id'> = {
        ...datos, uid: 'guest', cuentaId, eliminado: false, creadoEn: Date.now(),
      };
      const id = this.guestStorage.add('transacciones', nueva);
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return id;
    }

    const uid = this.authService.uid!;
    const nueva: Omit<Transaccion, 'id'> = {
      ...datos, uid, cuentaId, eliminado: false, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    // Id generado en el cliente (sin red): no bloqueamos la UI esperando el
    // ack del servidor, que offline no llega hasta reconectar.
    const nuevaRef = doc(ref);
    await setDoc(nuevaRef, nueva);
    return nuevaRef.id;
  }

  async editar(transaccion: Transaccion): Promise<void> {
    if (this.authService.esInvitado()) {
      const { id, ...datos } = transaccion;
      this.guestStorage.update('transacciones', id, datos as Record<string, unknown>);
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${transaccion.id}`);
    const { id, ...datos } = transaccion;
    await updateDoc(ref, datos);
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('transacciones', id, { eliminado: true });
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${id}`);
    await updateDoc(ref, { eliminado: true });
  }

  async restaurar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('transacciones', id, { eliminado: false });
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${id}`);
    await updateDoc(ref, { eliminado: false });
  }

  /**
   * `factorPorCuenta` mapea cada cuentaId a la tasa de conversión de SU divisa original
   * hacia la nueva divisa (1 si esa cuenta ya estaba en la nueva divisa).
   */
  async convertirMontos(factorPorCuenta: Record<string, number>): Promise<void> {
    if (this.authService.esInvitado()) {
      const todas = this.guestStorage.getAll<Transaccion>('transacciones');
      for (const t of todas) {
        const factor = factorPorCuenta[t.cuentaId] ?? 1;
        this.guestStorage.update('transacciones', t.id, { monto: round(t.monto * factor) });
      }
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    const snap = await getDocs(ref);
    if (snap.empty) return;
    const batch = writeBatch(this.firestore);
    snap.docs.forEach(d => {
      const data = d.data();
      const factor = factorPorCuenta[data['cuentaId']] ?? 1;
      batch.update(d.ref, { monto: round((data['monto'] ?? 0) * factor) });
    });
    await batch.commit();
  }

  horaFormateada(): string {
    const ahora = new Date();
    const h = ahora.getHours();
    const m = ahora.getMinutes().toString().padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  }

  async exportarCSV(): Promise<'compartido' | 'descargado'> {
    let datos: Transaccion[];
    if (this.authService.esInvitado()) {
      datos = this.guestStorage.getAll<Transaccion>('transacciones');
    } else {
      const uid = this.authService.uid;
      if (!uid) throw new Error('Inicia sesión para exportar tus movimientos.');
      const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
      const snap = await getDocs(ref);
      datos = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Transaccion);
    }

    const cuentas = new Map(this.cuentaService.cuentas().map((c) => [c.id, c.nombre]));
    const encabezados = ['Fecha', 'Hora', 'Tipo', 'Descripción', 'Categoría', 'Monto', 'Moneda', 'Cuenta', 'Periodo'];
    const escapar = (valor: unknown) => `"${String(valor ?? '').replace(/"/g, '""')}"`;
    const filas = datos.filter((t) => !t.eliminado).map((t) => [
      t.fecha, t.hora, t.tipo, t.descripcion, this.categoriaService.nombrePorId(t.categoriaId), t.monto,
      t.divisaOrigen ?? this.cuentaService.cuentas().find((c) => c.id === t.cuentaId)?.divisa ?? '',
      cuentas.get(t.cuentaId) ?? t.cuentaId, t.periodoId,
    ]);
    const csv = '\uFEFF' + [encabezados, ...filas].map((fila) => fila.map(escapar).join(',')).join('\r\n');
    const nombre = `finzy-movimientos-${new Date().toISOString().slice(0, 10)}.csv`;
    const archivo = new File([csv], nombre, { type: 'text/csv;charset=utf-8' });

    if (navigator.canShare?.({ files: [archivo] })) {
      await navigator.share({ files: [archivo], title: 'Exportación de Finzy' });
      return 'compartido';
    }

    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    URL.revokeObjectURL(url);
    return 'descargado';
  }

  horaInputA12h(horaInput: string): string {
    const [hh, mm] = horaInput.split(':');
    const h = parseInt(hh);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${mm} ${ampm}`;
  }

  hora12aInput(hora12: string): string {
    const [time, ampm] = hora12.split(' ');
    let [hh, mm] = time.split(':').map(Number);
    if (ampm === 'PM' && hh !== 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;
    return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
  }

  private refrescarLocal(periodoId: string): void {
    const todas = this.guestStorage.getAll<Transaccion>('transacciones')
      .filter(t => t.periodoId === periodoId)
      .sort((a, b) => b.creadoEn - a.creadoEn);
    this._transacciones.set(todas.filter(t => !t.eliminado));
    this._eliminados.set(todas.filter(t => t.eliminado).slice(0, MAX_ELIMINADOS));
  }
}
