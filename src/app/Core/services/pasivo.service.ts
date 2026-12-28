import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, writeBatch, increment,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Pasivo, Divisa, Transaccion } from '../models';

const round = (n: number) => Math.round(n * 100) / 100;
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';
import { ExchangeRateService } from './exchange-rate.service';
import { CuentaService } from './cuenta.service';

@Injectable({ providedIn: 'root' })
export class PasivoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);
  private exchangeRateService = inject(ExchangeRateService);
  private cuentaService = inject(CuentaService);

  readonly pasivos = signal<Pasivo[]>([]);
  readonly pasivosActivos = computed(() => this.pasivos().filter((p) => p.montoPagado < p.montoTotal));
  readonly pasivosLiquidados = computed(() => this.pasivos().filter((p) => p.montoPagado >= p.montoTotal));

  /**
   * Deuda total pendiente, agrupada por divisa. Nunca se suman montos de distintas
   * divisas entre sí (sería matemáticamente incorrecto) — si el usuario tiene pasivos
   * en más de una divisa, la UI debe mostrar una línea por cada una.
   */
  readonly totalDeudaPorDivisa = computed(() => {
    const totales: Partial<Record<Divisa, number>> = {};
    for (const p of this.pasivosActivos()) {
      const pendiente = p.montoTotal - p.montoPagado;
      totales[p.divisa] = round((totales[p.divisa] ?? 0) + pendiente);
    }
    return totales;
  });

  private sub?: Subscription;

  /** Los pasivos son globales — se cargan una sola vez para el usuario completo */
  iniciar(): void {
    if (this.authService.esInvitado()) {
      this.refrescarLocal();
      return;
    }

    this.sub?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/pasivos`);
    this.sub = (collectionData(ref, { idField: 'id' }) as any).subscribe(
      (data: Pasivo[]) => {
        const ordenados = [...data].sort((a, b) => b.creadoEn - a.creadoEn);
        this.pasivos.set(ordenados);
      },
    );
  }

  detener(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    this.pasivos.set([]);
  }

  async agregar(descripcion: string, montoTotal: number, fechaVencimiento: string, divisa: Divisa): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.add('pasivos', {
        uid: 'guest', descripcion, divisa, montoTotal, montoPagado: 0,
        fechaVencimiento, creadoEn: Date.now(),
      });
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const nuevo: Omit<Pasivo, 'id'> = {
      uid, descripcion, divisa, montoTotal, montoPagado: 0, fechaVencimiento, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/pasivos`);
    addDoc(ref, nuevo).catch((e) => console.error('Error al guardar pasivo:', e));
  }

  async editar(id: string, datos: Partial<Pick<Pasivo, 'descripcion' | 'montoTotal' | 'fechaVencimiento'>>): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('pasivos', id, datos as Record<string, unknown>);
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    updateDoc(ref, datos).catch((e) => console.error('Error al editar pasivo:', e));
  }

  /**
   * Abona `monto` (expresado en `divisaOrigen`, la divisa de la cuenta desde la que se paga)
   * al pasivo, convirtiéndolo primero a la divisa fija del pasivo. Devuelve el monto ya
   * convertido, por si el llamador lo necesita (p. ej. para mostrarlo en un toast).
   */
  async abonar(id: string, monto: number, divisaOrigen: Divisa): Promise<number> {
    const pasivo = this.pasivos().find((p) => p.id === id);
    if (!pasivo) return 0;

    const divisaPasivo = pasivo.divisa ?? divisaOrigen;
    const tasa = await this.exchangeRateService.getRate(divisaOrigen, divisaPasivo);
    const montoConvertido = round(monto * tasa);

    const nuevoMonto = Math.min(pasivo.montoPagado + montoConvertido, pasivo.montoTotal);

    if (this.authService.esInvitado()) {
      this.guestStorage.update('pasivos', id, { montoPagado: nuevoMonto });
      this.refrescarLocal();
      return montoConvertido;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    updateDoc(ref, { montoPagado: nuevoMonto }).catch((e) => console.error('Error al abonar pasivo:', e));
    return montoConvertido;
  }

  /** Atomically queues a liability payment, expense record, and account balance change. */
  async abonarConMovimiento(
    id: string,
    monto: number,
    divisaOrigen: Divisa,
    datos: Omit<Transaccion, 'id' | 'uid' | 'cuentaId' | 'creadoEn' | 'eliminado'>,
  ): Promise<number> {
    if (this.authService.esInvitado()) {
      throw new Error('Los invitados deben registrar el abono con el flujo local.');
    }

    const pasivo = this.pasivos().find(p => p.id === id);
    if (!pasivo) throw new Error('No se encontró el pasivo en este dispositivo.');
    if (!Number.isFinite(monto) || monto <= 0) throw new Error('El monto del abono no es válido.');

    const divisaPasivo = pasivo.divisa ?? divisaOrigen;
    const tasa = await this.exchangeRateService.getRate(divisaOrigen, divisaPasivo);
    const montoConvertido = round(monto * tasa);
    const restante = Math.max(0, pasivo.montoTotal - pasivo.montoPagado);
    if (montoConvertido > restante + 0.001) {
      throw new Error('El abono supera el saldo pendiente del pasivo.');
    }

    const cuentaId = this.cuentaService.cuentaActiva()?.id;
    if (!cuentaId) throw new Error('No hay una cuenta activa para registrar el abono.');
    const uid = this.authService.uid!;
    const pasivoRef = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    const txRef = doc(collection(this.firestore, `usuarios/${uid}/transacciones`));
    const cuentaRef = doc(this.firestore, `usuarios/${uid}/cuentas/${cuentaId}`);
    const batch = writeBatch(this.firestore);
    batch.update(pasivoRef, { montoPagado: increment(montoConvertido) });
    batch.set(txRef, { ...datos, uid, cuentaId, eliminado: false, saldoAplicado: true, creadoEn: Date.now(), monto });
    batch.update(cuentaRef, { saldo: increment(-monto) });
    void batch.commit().catch((e) => console.error('Error al sincronizar abono a pasivo:', e));
    return montoConvertido;
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.remove('pasivos', id);
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    deleteDoc(ref).catch((e) => console.error('Error al eliminar pasivo:', e));
  }

  // Nota: NO existe convertirMontos() aquí a propósito. Los pasivos tienen una divisa
  // propia y fija (Pasivo.divisa); cambiar la divisa global del usuario o de una cuenta
  // no debe alterar el monto ni la divisa del pasivo — solo la vista puede mostrarlo
  // convertido, nunca el dato guardado.

  private refrescarLocal(): void {
    const pasivos = this.guestStorage.getAll<Pasivo>('pasivos')
      .sort((a, b) => b.creadoEn - a.creadoEn);
    this.pasivos.set(pasivos);
  }
}
