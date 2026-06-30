import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, query, where,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Pasivo } from '../models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class PasivoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);

  readonly pasivos = signal<Pasivo[]>([]);
  readonly pasivosActivos = computed(() => this.pasivos().filter((p) => p.montoPagado < p.montoTotal));
  readonly pasivosLiquidados = computed(() => this.pasivos().filter((p) => p.montoPagado >= p.montoTotal));
  readonly totalDeuda = computed(() =>
    this.pasivosActivos().reduce((acc, p) => acc + (p.montoTotal - p.montoPagado), 0));

  private sub?: Subscription;

  iniciar(cuentaId: string): void {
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
    this.pasivos.set([]);
  }

  async agregar(cuentaId: string, descripcion: string, montoTotal: number, fechaVencimiento: string): Promise<void> {
    const uid = this.authService.uid!;
    const nuevo: Omit<Pasivo, 'id'> = {
      cuentaId, uid, descripcion, montoTotal, montoPagado: 0, fechaVencimiento, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/pasivos`);
    await addDoc(ref, nuevo);
  }

  async editar(id: string, datos: Partial<Pick<Pasivo, 'descripcion' | 'montoTotal' | 'fechaVencimiento'>>): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    await updateDoc(ref, datos);
  }

  async abonar(id: string, monto: number): Promise<void> {
    const pasivo = this.pasivos().find((p) => p.id === id);
    if (!pasivo) return;
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    await updateDoc(ref, { montoPagado: Math.min(pasivo.montoPagado + monto, pasivo.montoTotal) });
  }

  async eliminar(id: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/pasivos/${id}`);
    await deleteDoc(ref);
  }
}
