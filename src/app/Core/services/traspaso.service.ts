import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, deleteDoc, getDoc, query, where, or,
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
    const nuevo: Omit<Traspaso, 'id'> = {
      uid: 'guest',
      cuentaOrigenId,
      cuentaDestinoId,
      monto,
      montoDestino: efectivoDestino,
      divisaOrigen,
      divisaDestino,
      fecha,
      nota,
      creadoEn: Date.now(),
    };

    if (this.authService.esInvitado()) {
      this.guestStorage.add('traspasos', nuevo);
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
    } else {
      const uid = this.authService.uid!;
      const ref = collection(this.firestore, `usuarios/${uid}/traspasos`);
      await addDoc(ref, { ...nuevo, uid });
    }

    await this.cuentaService.actualizarSaldo(cuentaOrigenId, -monto);
    await this.cuentaService.actualizarSaldo(cuentaDestinoId, efectivoDestino);
    await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaOrigenId, -monto);
    await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaDestinoId, efectivoDestino);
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
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const t = snap.data() as Omit<Traspaso, 'id'>;
      const efectivoDestino = t.montoDestino ?? t.monto;
      await this.cuentaService.actualizarSaldo(t.cuentaOrigenId, t.monto);
      await this.cuentaService.actualizarSaldo(t.cuentaDestinoId, -efectivoDestino);
      await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaOrigenId, t.monto);
      await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaDestinoId, -efectivoDestino);
    }
    await deleteDoc(ref);
  }

  async convertirMontos(factor: number): Promise<void> {
    if (this.authService.esInvitado()) {
      const todos = this.guestStorage.getAll<Traspaso>('traspasos');
      for (const t of todos) {
        this.guestStorage.update('traspasos', t.id, { monto: round(t.monto * factor) });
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
      batch.update(d.ref, { monto: round((d.data()['monto'] ?? 0) * factor) });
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
