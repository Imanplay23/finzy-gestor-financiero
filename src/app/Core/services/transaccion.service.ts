import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, query, where, orderBy,
  getDocs, writeBatch, increment,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { MetaAhorro, Transaccion } from '../models';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';
import { GuestStorageService } from './guest-storage.service';
import { CategoriaService } from './categoria.service';
import { MetaService } from './meta.service';

const MAX_ELIMINADOS = 20;
const round = (n: number) => Math.round(n * 100) / 100;

@Injectable({ providedIn: 'root' })
export class TransaccionService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);
  private guestStorage = inject(GuestStorageService);
  private categoriaService = inject(CategoriaService);
  private metaService = inject(MetaService);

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
        ...datos, uid: 'guest', cuentaId, eliminado: false, saldoAplicado: true, creadoEn: Date.now(),
      };
      const id = this.guestStorage.add('transacciones', nueva);
      await this.cuentaService.actualizarSaldo(cuentaId, this.efectoSaldo(nueva));
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return id;
    }

    const uid = this.authService.uid!;
    const nueva: Omit<Transaccion, 'id'> = {
      ...datos, uid, cuentaId, eliminado: false, saldoAplicado: true, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    // Id generado en el cliente (sin red): no bloqueamos la UI esperando el
    // ack del servidor, que offline no llega hasta reconectar.
    const nuevaRef = doc(ref);
    // Firestore applies the write to its local cache immediately and queues it
    // for the server. Awaiting setDoc here would keep the form open while the
    // device is offline, even though the transaction is already available
    // locally and will be synchronized when connectivity returns.
    const batch = writeBatch(this.firestore);
    batch.set(nuevaRef, nueva);
    batch.update(doc(this.firestore, `usuarios/${uid}/cuentas/${cuentaId}`), {
      saldo: increment(this.efectoSaldo(nueva)),
    });
    void batch.commit().catch((e) => console.error('Error al sincronizar transacción y saldo:', e));
    return nuevaRef.id;
  }

  /** Atomically queues a goal contribution, its expense record, and account balance change. */
  async aportarAMeta(
    meta: MetaAhorro,
    monto: number,
    datos: Omit<Transaccion, 'id' | 'uid' | 'cuentaId' | 'creadoEn' | 'eliminado'>,
  ): Promise<string> {
    const restante = Math.max(0, meta.montoObjetivo - meta.montoActual);
    if (!Number.isFinite(monto) || monto <= 0 || monto > restante + 0.001) {
      throw new Error('El aporte supera el monto que falta para completar la meta.');
    }

    const cuentaId = this.cuentaService.cuentaActiva()?.id;
    if (!cuentaId || cuentaId !== meta.cuentaId) {
      throw new Error('La cuenta activa no corresponde a esta meta.');
    }

    if (this.authService.esInvitado()) {
      const metaLocal = this.guestStorage.getAll<MetaAhorro>('metas').find(m => m.id === meta.id);
      if (!metaLocal) throw new Error('No se encontró la meta en este dispositivo.');
      const montoAplicado = Math.min(monto, Math.max(0, metaLocal.montoObjetivo - metaLocal.montoActual));
      this.guestStorage.update('metas', meta.id, { montoActual: metaLocal.montoActual + montoAplicado });
      const tx: Omit<Transaccion, 'id'> = {
        ...datos, uid: 'guest', cuentaId, eliminado: false, saldoAplicado: true, creadoEn: Date.now(), monto: montoAplicado,
      };
      const id = this.guestStorage.add('transacciones', tx);
      this.metaService.iniciar(meta.cuentaId);
      await this.cuentaService.actualizarSaldo(cuentaId, -montoAplicado);
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return id;
    }

    const uid = this.authService.uid!;
    const metaRef = doc(this.firestore, `usuarios/${uid}/metas/${meta.id}`);
    const txRef = doc(collection(this.firestore, `usuarios/${uid}/transacciones`));
    const cuentaRef = doc(this.firestore, `usuarios/${uid}/cuentas/${cuentaId}`);
    const batch = writeBatch(this.firestore);
    batch.update(metaRef, { montoActual: increment(monto) });
    batch.set(txRef, { ...datos, uid, cuentaId, eliminado: false, saldoAplicado: true, creadoEn: Date.now(), monto });
    batch.update(cuentaRef, { saldo: increment(-monto) });
    void batch.commit().catch((e) => console.error('Error al sincronizar aporte a meta:', e));
    return txRef.id;
  }

  async editar(transaccion: Transaccion): Promise<void> {
    if (this.authService.esInvitado()) {
      const anterior = this.guestStorage.getAll<Transaccion>('transacciones').find(t => t.id === transaccion.id);
      const { id, ...datos } = transaccion;
      this.guestStorage.update('transacciones', id, {
        ...datos,
        saldoAplicado: anterior?.saldoAplicado === true,
      } as Record<string, unknown>);
      if (anterior?.saldoAplicado) {
        await this.cuentaService.actualizarSaldo(
          anterior.cuentaId,
          this.efectoSaldo(transaccion) - this.efectoSaldo(anterior),
        );
      }
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${transaccion.id}`);
    const { id, ...datos } = transaccion;
    const anterior = [...this._transacciones(), ...this._eliminados()].find(t => t.id === id);
    const batch = writeBatch(this.firestore);
    batch.update(ref, { ...datos, saldoAplicado: anterior?.saldoAplicado === true });
    if (anterior?.saldoAplicado) {
      const deltaSaldo = this.efectoSaldo(transaccion) - this.efectoSaldo(anterior);
      if (deltaSaldo !== 0) {
        batch.update(doc(this.firestore, `usuarios/${uid}/cuentas/${anterior.cuentaId}`), { saldo: increment(deltaSaldo) });
      }
    }
    void batch.commit().catch((e) => console.error('Error al sincronizar transacción editada:', e));
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      const t = this.guestStorage.getAll<Transaccion>('transacciones').find(x => x.id === id);
      if (t?.saldoAplicado) await this.cuentaService.actualizarSaldo(t.cuentaId, -this.efectoSaldo(t));
      this.guestStorage.update('transacciones', id, { eliminado: true });
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${id}`);
    const t = this._transacciones().find(x => x.id === id);
    const batch = writeBatch(this.firestore);
    batch.update(ref, { eliminado: true });
    if (t?.saldoAplicado) batch.update(doc(this.firestore, `usuarios/${uid}/cuentas/${t.cuentaId}`), { saldo: increment(-this.efectoSaldo(t)) });
    void batch.commit().catch((e) => console.error('Error al sincronizar eliminación de transacción:', e));
  }

  async restaurar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      const t = this.guestStorage.getAll<Transaccion>('transacciones').find(x => x.id === id);
      this.guestStorage.update('transacciones', id, { eliminado: false, saldoAplicado: t?.saldoAplicado === true });
      if (this.periodoIdActual) this.refrescarLocal(this.periodoIdActual);
      this.refrescarAbonosPasivosLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${id}`);
    const t = this._eliminados().find(x => x.id === id);
    const batch = writeBatch(this.firestore);
    batch.update(ref, { eliminado: false, saldoAplicado: t?.saldoAplicado === true });
    if (t?.saldoAplicado) batch.update(doc(this.firestore, `usuarios/${uid}/cuentas/${t.cuentaId}`), { saldo: increment(this.efectoSaldo(t)) });
    void batch.commit().catch((e) => console.error('Error al sincronizar restauración de transacción:', e));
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

  async obtenerTransaccionesEntreFechas(inicio: string, fin: string): Promise<Transaccion[]> {
    if (this.authService.esInvitado()) {
      return this.guestStorage.getAll<Transaccion>('transacciones')
        .filter((t) => t.fecha >= inicio && t.fecha <= fin && !t.eliminado);
    }

    const uid = this.authService.uid;
    if (!uid) return [];

    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    const consulta = query(ref, where('fecha', '>=', inicio), where('fecha', '<=', fin));
    try {
      const snap = await getDocs(consulta);
      return snap.docs
        .map((d) => ({ ...d.data(), id: d.id }) as Transaccion)
        .filter((t) => !t.eliminado);
    } catch {
      // Si no hay conexión, usa los movimientos ya cargados del período activo.
      return this._transacciones().filter(
        (t) => t.fecha >= inicio && t.fecha <= fin && !t.eliminado,
      );
    }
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

  private efectoSaldo(transaccion: Pick<Transaccion, 'tipo' | 'monto'>): number {
    return transaccion.tipo === 'ingreso' ? transaccion.monto : -transaccion.monto;
  }
}
