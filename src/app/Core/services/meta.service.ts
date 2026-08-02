import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, query, where,
  getDocs, writeBatch,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { MetaAhorro } from '../models';

const round = (n: number) => Math.round(n * 100) / 100;
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';

@Injectable({ providedIn: 'root' })
export class MetaService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);

  readonly metas = signal<MetaAhorro[]>([]);
  readonly metasActivas = computed(() => this.metas().filter((m) => m.montoActual < m.montoObjetivo));
  readonly metasCompletadas = computed(() => this.metas().filter((m) => m.montoActual >= m.montoObjetivo));

  private sub?: Subscription;
  private cuentaIdActual: string | null = null;

  iniciar(cuentaId: string): void {
    this.cuentaIdActual = cuentaId;

    if (this.authService.esInvitado()) {
      this.refrescarLocal(cuentaId);
      return;
    }

    this.sub?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/metas`);
    const q = query(ref, where('cuentaId', '==', cuentaId));
    this.sub = (collectionData(q, { idField: 'id' }) as any).subscribe(
      (data: MetaAhorro[]) => {
        const ordenadas = [...data].sort((a, b) => b.creadoEn - a.creadoEn);
        this.metas.set(ordenadas);
      },
    );
  }

  detener(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    this.metas.set([]);
  }

  async agregar(cuentaId: string, nombre: string, montoObjetivo: number, fechaLimite: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.add('metas', {
        cuentaId, uid: 'guest', nombre, montoObjetivo, montoActual: 0,
        fechaLimite, creadoEn: Date.now(),
      });
      this.refrescarLocal(cuentaId);
      return;
    }

    const uid = this.authService.uid!;
    const nueva: Omit<MetaAhorro, 'id'> = {
      cuentaId, uid, nombre, montoObjetivo, montoActual: 0, fechaLimite, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/metas`);
    addDoc(ref, nueva).catch((e) => console.error('Error al guardar meta:', e));
  }

  async editar(id: string, datos: Partial<Pick<MetaAhorro, 'nombre' | 'montoObjetivo' | 'fechaLimite'>>): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('metas', id, datos as Record<string, unknown>);
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/metas/${id}`);
    updateDoc(ref, datos).catch((e) => console.error('Error al editar meta:', e));
  }

  async aportar(id: string, monto: number): Promise<void> {
    const meta = this.metas().find((m) => m.id === id);
    if (!meta) return;

    const nuevoMonto = Math.min(meta.montoActual + monto, meta.montoObjetivo);

    if (this.authService.esInvitado()) {
      this.guestStorage.update('metas', id, { montoActual: nuevoMonto });
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/metas/${id}`);
    updateDoc(ref, { montoActual: nuevoMonto }).catch((e) => console.error('Error al aportar a meta:', e));
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.remove('metas', id);
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/metas/${id}`);
    deleteDoc(ref).catch((e) => console.error('Error al eliminar meta:', e));
  }

  /**
   * `factorPorCuenta` mapea cada cuentaId a la tasa de conversión de SU divisa original
   * hacia la nueva divisa (1 si esa cuenta ya estaba en la nueva divisa).
   */
  async convertirMontos(factorPorCuenta: Record<string, number>): Promise<void> {
    if (this.authService.esInvitado()) {
      const metas = this.guestStorage.getAll<MetaAhorro>('metas');
      for (const m of metas) {
        const factor = factorPorCuenta[m.cuentaId] ?? 1;
        this.guestStorage.update('metas', m.id, {
          montoObjetivo: round(m.montoObjetivo * factor),
          montoActual: round(m.montoActual * factor),
        });
      }
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/metas`);
    const snap = await getDocs(ref);
    if (snap.empty) return;
    const batch = writeBatch(this.firestore);
    snap.docs.forEach(d => {
      const data = d.data();
      const factor = factorPorCuenta[data['cuentaId']] ?? 1;
      batch.update(d.ref, {
        montoObjetivo: round((data['montoObjetivo'] ?? 0) * factor),
        montoActual: round((data['montoActual'] ?? 0) * factor),
      });
    });
    await batch.commit();
  }

  private refrescarLocal(cuentaId: string): void {
    const metas = this.guestStorage.getAll<MetaAhorro>('metas')
      .filter(m => m.cuentaId === cuentaId)
      .sort((a, b) => b.creadoEn - a.creadoEn);
    this.metas.set(metas);
  }
}
