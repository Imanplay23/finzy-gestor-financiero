import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, setDoc, updateDoc, query, where, orderBy, limit, getDocs, writeBatch,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Periodo, TipoPeriodo } from '../models';
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';

const round = (n: number) => Math.round(n * 100) / 100;

@Injectable({ providedIn: 'root' })
export class PeriodoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);

  readonly periodoActivo = signal<Periodo | null>(null);
  readonly historial = signal<Periodo[]>([]);
  readonly periodoInicialCargado = signal(false);
  readonly historialInicialCargado = signal(false);

  private periodoSub?: Subscription;
  private cuentaIdActual: string | null = null;

  iniciarPeriodoActivo(cuentaId: string): void {
    this.cuentaIdActual = cuentaId;
    this.periodoInicialCargado.set(false);

    if (this.authService.esInvitado()) {
      this.refrescarPeriodoLocal(cuentaId);
      this.periodoInicialCargado.set(true);
      return;
    }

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
      this.guestStorage.update('periodos', periodo.id, {
        presupuesto: (periodo.presupuesto ?? 0) + delta,
      });
      // Refresh the signal if this is the active cuenta's periodo
      if (this.cuentaIdActual === cuentaId) {
        this.refrescarPeriodoLocal(cuentaId);
      }
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref, where('cuentaId', '==', cuentaId), where('activo', '==', true), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) {
      if (crearPeriodoSiNoExiste && delta > 0) {
        this.crearPeriodoRecibido(cuentaId, delta, false);
      }
      return;
    }
    const periodoDoc = snap.docs[0];
    const datos = periodoDoc.data() as Periodo;
    updateDoc(periodoDoc.ref, { presupuesto: (datos.presupuesto ?? 0) + delta })
      .catch((e) => console.error('Error al ajustar presupuesto por traspaso:', e));
  }

  /** Crea un periodo para una cuenta que recibe dinero y todavía no tiene uno activo. */
  private crearPeriodoRecibido(cuentaId: string, montoRecibido: number, esInvitado: boolean): void {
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
    setDoc(nuevoRef, nuevo).catch((e) => console.error('Error al crear periodo por traspaso:', e));
    // No cambiar el periodo visible si el usuario está en otra cuenta.
    if (this.cuentaIdActual === cuentaId) {
      this.periodoActivo.set({ ...nuevo, id: nuevoRef.id });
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
    await updateDoc(ref, { presupuesto });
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
    await updateDoc(ref, { presupuestosCategoria: presupuestos });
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
