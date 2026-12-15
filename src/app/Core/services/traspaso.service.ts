import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, setDoc, deleteDoc, getDoc, query, where, or,
  getDocs, writeBatch,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Traspaso } from '../models';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';
import { PeriodoService } from './periodo.service';
import { GuestStorageService } from './guest-storage.service';

const round = (n: number) => Math.round(n * 100) / 100;

@Injectable({ providedIn: 'root' })
export class TraspasoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);
  private periodoService = inject(PeriodoService);
  private guestStorage = inject(GuestStorageService);

  readonly traspasos = signal<Traspaso[]>([]);
  private sub: Subscription | null = null;
  private cuentaIdActual: string | null = null;

  iniciar(cuentaId: string): void {
    this.cuentaIdActual = cuentaId;
    this.detener();

    if (this.authService.esInvitado()) {
      this.refrescarLocal(cuentaId);
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/traspasos`);
    const q = query(ref,
      or(
        where('cuentaOrigenId', '==', cuentaId),
        where('cuentaDestinoId', '==', cuentaId),
      ),
    );
    this.sub = (collectionData(q, { idField: 'id' }) as any).subscribe(
      (data: Traspaso[]) => {
        const ordenados = [...data].sort((a, b) => b.creadoEn - a.creadoEn);
        this.traspasos.set(ordenados);
      },
    );
  }

  detener(): void {
    this.sub?.unsubscribe();
    this.sub = null;
    this.traspasos.set([]);
  }

  async agregar(
    cuentaOrigenId: string,
    cuentaDestinoId: string,
    monto: number,
    fecha: string,
    nota?: string,
    montoDestino?: number,
    divisaOrigen?: string,
    divisaDestino?: string,
  ): Promise<void> {
    const efectivoDestino = montoDestino ?? monto;
    
    // Construimos el objeto limpiando explícitamente propiedades undefined por si acaso
    const nuevo: Omit<Traspaso, 'id'> = {
      uid: 'guest',
      cuentaOrigenId,
      cuentaDestinoId,
      monto,
      montoDestino: efectivoDestino,
      fecha,
      creadoEn: Date.now(),
    };

    if (nota !== undefined) nuevo.nota = nota;
    if (divisaOrigen !== undefined) nuevo.divisaOrigen = divisaOrigen;
    if (divisaDestino !== undefined) nuevo.divisaDestino = divisaDestino;

    if (this.authService.esInvitado()) {
      this.guestStorage.add('traspasos', nuevo);
      
      // Actualizamos saldos localmente
      await this.cuentaService.actualizarSaldo(cuentaOrigenId, -monto);
      await this.cuentaService.actualizarSaldo(cuentaDestinoId, efectivoDestino);
      await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaOrigenId, -monto);
      await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaDestinoId, efectivoDestino, true);
      
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
    } else {
      const uid = this.authService.uid!;
      const ref = collection(this.firestore, `usuarios/${uid}/traspasos`);

      // Id generado en el cliente (sin red): no bloqueamos la UI esperando el
      // ack del servidor, que offline no llega hasta reconectar. El resto de
      // los ajustes (saldos, presupuestos) también quedan aplicados al
      // instante en el caché local de cada servicio.
      const nuevaRef = doc(ref);
      setDoc(nuevaRef, { ...nuevo, uid }).catch((e) => console.error('Error al guardar traspaso:', e));

      await this.cuentaService.actualizarSaldo(cuentaOrigenId, -monto);
      await this.cuentaService.actualizarSaldo(cuentaDestinoId, efectivoDestino);
      await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaOrigenId, -monto);
      await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaDestinoId, efectivoDestino, true);
    }
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      const t = this.guestStorage.getAll<Traspaso>('traspasos').find(x => x.id === id);
      if (t) {
        const efectivoDestino = t.montoDestino ?? t.monto;
        await this.cuentaService.actualizarSaldo(t.cuentaOrigenId, t.monto);
        await this.cuentaService.actualizarSaldo(t.cuentaDestinoId, -efectivoDestino);
        await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaOrigenId, t.monto);
        await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaDestinoId, -efectivoDestino);
        this.guestStorage.remove('traspasos', id);
        if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      }
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/traspasos/${id}`);
    // Lectura puntual: con persistencia offline habilitada, se resuelve desde
    // el caché local al instante si no hay red, no se queda esperando.
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const t = snap.data() as Omit<Traspaso, 'id'>;
      const efectivoDestino = t.montoDestino ?? t.monto;
      await this.cuentaService.actualizarSaldo(t.cuentaOrigenId, t.monto);
      await this.cuentaService.actualizarSaldo(t.cuentaDestinoId, -efectivoDestino);
      await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaOrigenId, t.monto);
      await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaDestinoId, -efectivoDestino);
    }
    deleteDoc(ref).catch((e) => console.error('Error al eliminar traspaso:', e));
  }

  /**
   * `factorPorCuenta` mapea cada cuentaId a la tasa de conversión de SU divisa original
   * hacia la nueva divisa. `monto` (en la divisa de origen) se convierte con el factor
   * de cuentaOrigenId, y `montoDestino` (en la divisa de destino) con el factor de
   * cuentaDestinoId — nunca con el mismo factor, ya que pueden ser divisas distintas.
   */
  async convertirMontos(factorPorCuenta: Record<string, number>, nuevaDivisa: string): Promise<void> {
    if (this.authService.esInvitado()) {
      const todos = this.guestStorage.getAll<Traspaso>('traspasos');
      for (const t of todos) {
        const factorOrigen = factorPorCuenta[t.cuentaOrigenId] ?? 1;
        const factorDestino = factorPorCuenta[t.cuentaDestinoId] ?? 1;
        this.guestStorage.update('traspasos', t.id, {
          monto: round(t.monto * factorOrigen),
          montoDestino: round((t.montoDestino ?? t.monto) * factorDestino),
          divisaOrigen: nuevaDivisa,
          divisaDestino: nuevaDivisa,
        });
      }
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/traspasos`);
    const snap = await getDocs(ref);
    if (snap.empty) return;
    const batch = writeBatch(this.firestore);
    snap.docs.forEach(d => {
      const data = d.data();
      const factorOrigen = factorPorCuenta[data['cuentaOrigenId']] ?? 1;
      const factorDestino = factorPorCuenta[data['cuentaDestinoId']] ?? 1;
      batch.update(d.ref, {
        monto: round((data['monto'] ?? 0) * factorOrigen),
        montoDestino: round((data['montoDestino'] ?? data['monto'] ?? 0) * factorDestino),
        divisaOrigen: nuevaDivisa,
        divisaDestino: nuevaDivisa,
      });
    });
    await batch.commit();
  }

  private refrescarLocal(cuentaId: string): void {
    const todos = this.guestStorage.getAll<Traspaso>('traspasos')
      .filter(t => t.cuentaOrigenId === cuentaId || t.cuentaDestinoId === cuentaId)
      .sort((a, b) => b.creadoEn - a.creadoEn);
    this.traspasos.set(todos);
  }
}
