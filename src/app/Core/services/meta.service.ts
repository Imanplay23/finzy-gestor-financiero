import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, query, where,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { MetaAhorro } from '../models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class MetaService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);

  readonly metas = signal<MetaAhorro[]>([]);
  readonly metasActivas = computed(() => this.metas().filter((m) => m.montoActual < m.montoObjetivo));
  readonly metasCompletadas = computed(() => this.metas().filter((m) => m.montoActual >= m.montoObjetivo));

  private sub?: Subscription;

  iniciar(cuentaId: string): void {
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
    this.metas.set([]);
  }

  async agregar(cuentaId: string, nombre: string, montoObjetivo: number, fechaLimite: string): Promise<void> {
    const uid = this.authService.uid!;
    const nueva: Omit<MetaAhorro, 'id'> = {
      cuentaId, uid, nombre, montoObjetivo, montoActual: 0, fechaLimite, creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/metas`);
    await addDoc(ref, nueva);
  }

  async editar(id: string, datos: Partial<Pick<MetaAhorro, 'nombre' | 'montoObjetivo' | 'fechaLimite'>>): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/metas/${id}`);
    await updateDoc(ref, datos);
  }

  async aportar(id: string, monto: number): Promise<void> {
    const meta = this.metas().find((m) => m.id === id);
    if (!meta) return;
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/metas/${id}`);
    await updateDoc(ref, { montoActual: Math.min(meta.montoActual + monto, meta.montoObjetivo) });
  }

  async eliminar(id: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/metas/${id}`);
    await deleteDoc(ref);
  }
}
