import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, setDoc, updateDoc, query, where, orderBy, limit, getDocs, writeBatch, increment, deleteField, arrayUnion,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Periodo, TipoPeriodo } from '../models';
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';

const round = (n: number) => Math.round(n * 100) / 100;

interface AjusteTraspasoPendiente {
  operationId: string;
  uid: string;
  cuentaId: string;
  delta: number;
  crearPeriodoSiNoExiste: boolean;
}

@Injectable({ providedIn: 'root' })
export class PeriodoService {
  private readonly AJUSTES_PENDIENTES_KEY = 'finzy_ajustes_traspaso_pendientes';
  private procesandoAjustesPendientes = false;
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);

  readonly periodoActivo = signal<Periodo | null>(null);
  readonly historial = signal<Periodo[]>([]);
  readonly periodoInicialCargado = signal(false);
  readonly historialInicialCargado = signal(false);

  private periodoSub?: Subscription;
  private cuentaIdActual: string | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => void this.reintentarAjustesPendientes());
      if (navigator.onLine) queueMicrotask(() => void this.reintentarAjustesPendientes());
    }
  }

  iniciarPeriodoActivo(cuentaId: string): void {
    this.cuentaIdActual = cuentaId;
    this.periodoInicialCargado.set(false);

    if (this.authService.esInvitado()) {
      this.refrescarPeriodoLocal(cuentaId);
      this.periodoInicialCargado.set(true);
      return;
    }

    void this.reintentarAjustesPendientes();

    this.periodoSub?.unsubscribe();
    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref,
      where('cuentaId', '==', cuentaId),
      where('activo', '==', true),
      limit(1),
    );
    this.periodoSub = (collectionData(q, { idField: 'id' }) as any).subscribe(
      (data: Periodo[]) => {
        this.periodoActivo.set(data.length > 0 ? data[0] : null);
        this.periodoInicialCargado.set(true);
      },
    );
  }

  detenerPeriodo(): void {
    this.periodoSub?.unsubscribe();
    this.periodoSub = undefined;
    this.periodoActivo.set(null);
    this.historial.set([]);
    this.periodoInicialCargado.set(false);
    this.historialInicialCargado.set(false);
    this.cuentaIdActual = null;
  }

  async cargarHistorial(cuentaId: string): Promise<void> {
    this.historialInicialCargado.set(false);
    if (this.authService.esInvitado()) {
      const periodos = this.guestStorage.getAll<Periodo>('periodos')
        .filter(p => p.cuentaId === cuentaId && !p.activo)
        .sort((a, b) => b.creadoEn - a.creadoEn);
      this.historial.set(periodos);
      this.historialInicialCargado.set(true);
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref,
      where('cuentaId', '==', cuentaId),
      where('activo', '==', false),
      orderBy('creadoEn', 'desc'),
    );
    try {
      const snap = await getDocs(q);
      this.historial.set(snap.docs.map((d) => ({ ...d.data(), id: d.id } as Periodo)));
    } catch (error) {
      console.warn('No se pudo cargar el historial de periodos:', error);
      this.historial.set([]);
    } finally {
      this.historialInicialCargado.set(true);
    }
  }

  async crear(cuentaId: string, presupuesto: number, tipo: TipoPeriodo): Promise<string> {
    const fechaInicio = this.hoy();
    const fechaFin = this.calcularFechaFin(fechaInicio, tipo);

    if (this.authService.esInvitado()) {
      const nuevo: Omit<Periodo, 'id'> = {
        cuentaId, uid: 'guest', tipo, fechaInicio, fechaFin,
        presupuesto, activo: true, creadoEn: Date.now(),
      };
      const id = this.guestStorage.add('periodos', nuevo);
      this.periodoActivo.set({ ...nuevo, id });
      return id;
    }

    const uid = this.authService.uid!;
    const nuevo: Omit<Periodo, 'id'> = {
      cuentaId, uid, tipo, fechaInicio, fechaFin,
      presupuesto, activo: true, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    // Id generado en el cliente (sin red): no bloqueamos la UI esperando el
    // ack del servidor, que offline no llega hasta reconectar.
    const nuevoRef = doc(ref);
    setDoc(nuevoRef, nuevo).catch((e) => console.error('Error al crear periodo:', e));
    this.periodoActivo.set({ ...nuevo, id: nuevoRef.id });
    return nuevoRef.id;
  }

  async cerrar(periodo: Periodo, totalGastado: number, totalIngresado: number): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('periodos', periodo.id, { activo: false, totalGastado, totalIngresado });
      this.periodoActivo.set(null);
      if (this.cuentaIdActual) await this.cargarHistorial(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/periodos/${periodo.id}`);
    updateDoc(ref, { activo: false, totalGastado, totalIngresado }).catch((e) => console.error('Error al cerrar periodo:', e));
    this.periodoActivo.set(null);
  }

  async ajustarPresupuestoPorTraspaso(
    cuentaId: string,
    delta: number,
    crearPeriodoSiNoExiste = false,
    operationId = `traspaso-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    desdePendiente = false,
  ): Promise<void> {
    if (this.authService.esInvitado()) {
      const periodo = this.guestStorage.getAll<Periodo>('periodos')
        .find(p => p.cuentaId === cuentaId && p.activo);
      if (!periodo) {
        if (crearPeriodoSiNoExiste && delta > 0) {
          this.crearPeriodoRecibido(cuentaId, delta, true);
        }
        return;
      }
      if ((periodo.ajustesTraspaso ?? []).includes(operationId)) return;
      this.guestStorage.update('periodos', periodo.id, {
        presupuesto: (periodo.presupuesto ?? 0) + delta,
        ajustesTraspaso: [...(periodo.ajustesTraspaso ?? []), operationId],
      });
      // Refresh the signal if this is the active cuenta's periodo
      if (this.cuentaIdActual === cuentaId) {
        this.refrescarPeriodoLocal(cuentaId);
      }
      return;
    }

    const uid = this.authService.uid!;
    const activo = this.periodoActivo();
    if (activo?.cuentaId === cuentaId && activo.activo) {
      if ((activo.ajustesTraspaso ?? []).includes(operationId)) return;
      // The active period is already in Firestore's local cache. Updating it
      // directly keeps the budget responsive offline and queues the delta for
      // synchronization without a network-backed query.
      const activoRef = doc(this.firestore, `usuarios/${uid}/periodos/${activo.id}`);
      try {
        await updateDoc(activoRef, {
          presupuesto: increment(delta),
          ajustesTraspaso: arrayUnion(operationId),
        });
      } catch (e) {
        this.guardarAjustePendiente({ operationId, uid, cuentaId, delta, crearPeriodoSiNoExiste });
        if (desdePendiente) throw e;
      }
      return;
    }
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref, where('cuentaId', '==', cuentaId), where('activo', '==', true), limit(1));
    try {
      const snap = await getDocs(q);
      if (snap.empty) {
        if (!navigator.onLine) {
          this.guardarAjustePendiente({ operationId, uid, cuentaId, delta, crearPeriodoSiNoExiste });
          if (desdePendiente) throw new Error('La conexión se perdió al reintentar el ajuste de presupuesto.');
          return;
        }
        if (crearPeriodoSiNoExiste && delta > 0) {
          await this.crearPeriodoRecibido(cuentaId, delta, false, operationId);
        }
        return;
      }
      const periodoDoc = snap.docs[0];
      const aplicado = (periodoDoc.data()['ajustesTraspaso'] as string[] | undefined) ?? [];
      if (aplicado.includes(operationId)) return;
      await updateDoc(periodoDoc.ref, {
        presupuesto: increment(delta),
        ajustesTraspaso: arrayUnion(operationId),
      });
    } catch (e) {
      this.guardarAjustePendiente({ operationId, uid, cuentaId, delta, crearPeriodoSiNoExiste });
      if (desdePendiente) throw e;
    }
  }

  /** Crea un periodo para una cuenta que recibe dinero y todavía no tiene uno activo. */
  private async crearPeriodoRecibido(
    cuentaId: string,
    montoRecibido: number,
    esInvitado: boolean,
    operationId?: string,
  ): Promise<void> {
    const uid = esInvitado ? 'guest' : this.authService.uid!;
    const tipo = this.authService.usuario()?.tipoPeriodo ?? 'mensual';
    const fechaInicio = this.hoy();
    const nuevo: Omit<Periodo, 'id'> = {
      cuentaId,
      uid,
      tipo,
      fechaInicio,
      fechaFin: this.calcularFechaFin(fechaInicio, tipo),
      presupuesto: round(montoRecibido),
      ajustesTraspaso: operationId ? [operationId] : [],
      activo: true,
      creadoEn: Date.now(),
    };

    if (esInvitado) {
      this.guestStorage.add('periodos', nuevo);
      if (this.cuentaIdActual === cuentaId) this.refrescarPeriodoLocal(cuentaId);
      return;
    }

    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const nuevoRef = doc(ref);
    await setDoc(nuevoRef, nuevo);
    // No cambiar el periodo visible si el usuario está en otra cuenta.
    if (this.cuentaIdActual === cuentaId) {
      this.periodoActivo.set({ ...nuevo, id: nuevoRef.id });
    }
  }

  private guardarAjustePendiente(ajuste: AjusteTraspasoPendiente): void {
    try {
      const pendientes = this.leerAjustesPendientes();
      if (!pendientes.some(p => p.operationId === ajuste.operationId && p.uid === ajuste.uid)) {
        localStorage.setItem(this.AJUSTES_PENDIENTES_KEY, JSON.stringify([...pendientes, ajuste]));
      }
    } catch (e) {
      console.error('No se pudo guardar el ajuste de presupuesto pendiente:', e);
    }
  }

  private leerAjustesPendientes(): AjusteTraspasoPendiente[] {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(this.AJUSTES_PENDIENTES_KEY) ?? '[]');
      return Array.isArray(value) ? value as AjusteTraspasoPendiente[] : [];
    } catch {
      return [];
    }
  }

  private async reintentarAjustesPendientes(): Promise<void> {
    if (this.procesandoAjustesPendientes || !navigator.onLine || !this.authService.uid) return;
    this.procesandoAjustesPendientes = true;
    try {
      const uid = this.authService.uid;
      const pendientes = this.leerAjustesPendientes();
      const conservar: AjusteTraspasoPendiente[] = [];
      for (const ajuste of pendientes) {
        if (ajuste.uid !== uid) {
          conservar.push(ajuste);
          continue;
        }
        try {
          await this.ajustarPresupuestoPorTraspaso(
            ajuste.cuentaId,
            ajuste.delta,
            ajuste.crearPeriodoSiNoExiste,
            ajuste.operationId,
            true,
          );
        } catch {
          conservar.push(ajuste);
        }
      }
      try {
        localStorage.setItem(this.AJUSTES_PENDIENTES_KEY, JSON.stringify(conservar));
      } catch (e) {
        console.error('No se pudieron actualizar los ajustes de presupuesto pendientes:', e);
      }
    } finally {
      this.procesandoAjustesPendientes = false;
    }
  }

  async actualizarPresupuesto(periodoId: string, presupuesto: number): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('periodos', periodoId, { presupuesto });
      const actual = this.periodoActivo();
      if (actual?.id === periodoId) {
        this.periodoActivo.set({ ...actual, presupuesto });
      }
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/periodos/${periodoId}`);
    void updateDoc(ref, { presupuesto })
      .catch((e) => console.error('Error al sincronizar presupuesto:', e));
  }

  async actualizarPresupuestoCategoria(periodo: Periodo, categoriaId: string, monto: number | null): Promise<void> {
    const presupuestos = { ...(periodo.presupuestosCategoria ?? {}) };
    if (monto === null) delete presupuestos[categoriaId];
    else presupuestos[categoriaId] = monto;

    if (this.authService.esInvitado()) {
      this.guestStorage.update('periodos', periodo.id, { presupuestosCategoria: presupuestos });
      this.periodoActivo.set({ ...periodo, presupuestosCategoria: presupuestos });
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/periodos/${periodo.id}`);
    const campo = `presupuestosCategoria.${categoriaId}`;
    void updateDoc(ref, { [campo]: monto === null ? deleteField() : monto })
      .catch((e) => console.error('Error al sincronizar presupuesto de categoría:', e));
  }

  /**
   * `factorPorCuenta` mapea cada cuentaId al factor de conversión correspondiente a
   * LA DIVISA ORIGINAL de esa cuenta (1 si esa cuenta ya estaba en la divisa nueva).
   * Así cada periodo se convierte con la tasa correcta según la cuenta a la que pertenece,
   * en lugar de aplicar un único factor global a todo indiscriminadamente.
   */
  async convertirMontos(factorPorCuenta: Record<string, number>): Promise<void> {
    if (this.authService.esInvitado()) {
      const periodos = this.guestStorage.getAll<Periodo>('periodos');
      for (const p of periodos) {
        const factor = factorPorCuenta[p.cuentaId] ?? 1;
        const presupuestosCategoria = this.convertirPresupuestosCategoria(p.presupuestosCategoria ?? {}, factor);
        this.guestStorage.update('periodos', p.id, {
          presupuesto: round((p.presupuesto ?? 0) * factor),
          totalGastado: round((p.totalGastado ?? 0) * factor),
          totalIngresado: round((p.totalIngresado ?? 0) * factor),
          presupuestosCategoria,
        });
      }
      if (this.cuentaIdActual) this.refrescarPeriodoLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const snap = await getDocs(ref);
    if (snap.empty) return;
    const batch = writeBatch(this.firestore);
    snap.docs.forEach(d => {
      const data = d.data();
      const factor = factorPorCuenta[data['cuentaId']] ?? 1;
      const presupuestosCategoria = this.convertirPresupuestosCategoria(
        (data['presupuestosCategoria'] ?? {}) as Record<string, number>, factor,
      );
      batch.update(d.ref, {
        presupuesto: round((data['presupuesto'] ?? 0) * factor),
        totalGastado: round((data['totalGastado'] ?? 0) * factor),
        totalIngresado: round((data['totalIngresado'] ?? 0) * factor),
        presupuestosCategoria,
      });
    });
    await batch.commit();
  }

  porcentajeGastado(gastado: number, presupuesto: number): number {
    if (presupuesto <= 0) return 0;
    return Math.min((gastado / presupuesto) * 100, 100);
  }

  private convertirPresupuestosCategoria(presupuestos: Record<string, number>, factor: number): Record<string, number> {
    const convertidos: Record<string, number> = {};
    for (const [id, monto] of Object.entries(presupuestos)) convertidos[id] = round(monto * factor);
    return convertidos;
  }

  private refrescarPeriodoLocal(cuentaId: string): void {
    const periodo = this.guestStorage.getAll<Periodo>('periodos')
      .find(p => p.cuentaId === cuentaId && p.activo) ?? null;
    this.periodoActivo.set(periodo);
  }

  private hoy(): string {
    return new Date().toISOString().split('T')[0];
  }

  private calcularFechaFin(inicio: string, tipo: TipoPeriodo): string {
    const fecha = new Date(inicio + 'T00:00:00');
    if (tipo === 'mensual') fecha.setMonth(fecha.getMonth() + 1);
    else if (tipo === 'quincenal') fecha.setDate(fecha.getDate() + 14);
    else fecha.setDate(fecha.getDate() + 6);
    fecha.setDate(fecha.getDate() - 1);
    return fecha.toISOString().split('T')[0];
  }
}
