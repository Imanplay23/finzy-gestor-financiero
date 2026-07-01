import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, query, where,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Pasivo } from '../models';
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';

@Injectable({ providedIn: 'root' })
export class PasivoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);

  readonly pasivos = signal<Pasivo[]>([]);
  readonly pasivosActivos = computed(() => this.pasivos().filter((p) => p.montoPagado < p.montoTotal));
  readonly pasivosLiquidados = computed(() => this.pasivos().filter((p) => p.montoPagado >= p.montoTotal));
  readonly totalDeuda = computed(() =>
    this.pasivosActivos().reduce((acc, p) => acc + (p.montoTotal - p.montoPagado), 0));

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

    const ref = collection(this.firestore, `usuarios/${uid}/pasivos`);
    const q = query(ref, where('cuentaId', '==', cuentaId));
    this.sub = (collectionData(q, { idField: 'id' }) as any).subscribe(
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

  async agregar(cuentaId: string, descripcion: string, montoTotal: number, fechaVencimiento: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.add('pasivos', {
        cuentaId, uid: 'guest', descripcion, montoTotal, montoPagado: 0,
        fechaVencimiento, creadoEn: Date.now(),
      });
      this.refrescarLocal(cuentaId);
      return;
    }

    const uid = this.authService.uid!;
    const nuevo: Omit<Pasivo, 'id'> = {
      cuentaId, uid, descripcion, montoTotal, montoPagado: 0, fechaVencimiento, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/pasivos`);
    await addDoc(ref, nuevo);
  }

  async editar(id: string, datos: Partial<Pick<Pasivo, 'descripcion' | 'montoTotal' | 'fechaVencimiento'>>): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('pasivos', id, datos as Record<string, unknown>);
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    await updateDoc(ref, datos);
  }

  async abonar(id: string, monto: number): Promise<void> {
    const pasivo = this.pasivos().find((p) => p.id === id);
    if (!pasivo) return;

    const nuevoMonto = Math.min(pasivo.montoPagado + monto, pasivo.montoTotal);

    if (this.authService.esInvitado()) {
      this.guestStorage.update('pasivos', id, { montoPagado: nuevoMonto });
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    await updateDoc(ref, { montoPagado: nuevoMonto });
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.remove('pasivos', id);
      if (this.cuentaIdActual) this.refrescarLocal(this.cuentaIdActual);
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    await deleteDoc(ref);
  }

  private refrescarLocal(cuentaId: string): void {
    const pasivos = this.guestStorage.getAll<Pasivo>('pasivos')
      .filter(p => p.cuentaId === cuentaId)
      .sort((a, b) => b.creadoEn - a.creadoEn);
    this.pasivos.set(pasivos);
  }
}
