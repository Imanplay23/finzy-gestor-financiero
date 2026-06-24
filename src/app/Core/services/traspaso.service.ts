import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, deleteDoc, getDoc, query, where, or,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Traspaso } from '../models';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';
import { PeriodoService } from './periodo.service';

@Injectable({ providedIn: 'root' })
export class TraspasoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);
  private periodoService = inject(PeriodoService);

  readonly traspasos = signal<Traspaso[]>([]);
  private sub: Subscription | null = null;

  iniciar(cuentaId: string): void {
    this.detener();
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
  ): Promise<void> {
    const uid = this.authService.uid!;
    const nuevo: Omit<Traspaso, 'id'> = {
      uid,
      cuentaOrigenId,
      cuentaDestinoId,
      monto,
      fecha,
      nota,
      creadoEn: Date.now(),
    };
    const ref = collection(this.firestore, `usuarios/${uid}/traspasos`);
    await addDoc(ref, nuevo);

    // Débitar origen, acreditar destino (saldo y presupuesto del periodo)
    await this.cuentaService.actualizarSaldo(cuentaOrigenId, -monto);
    await this.cuentaService.actualizarSaldo(cuentaDestinoId, monto);
    await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaOrigenId, -monto);
    await this.periodoService.ajustarPresupuestoPorTraspaso(cuentaDestinoId, monto);
  }

  async eliminar(id: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/traspasos/${id}`);

    // Leer el traspaso antes de eliminar para revertir saldos
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const t = snap.data() as Omit<Traspaso, 'id'>;
      await this.cuentaService.actualizarSaldo(t.cuentaOrigenId, t.monto);
      await this.cuentaService.actualizarSaldo(t.cuentaDestinoId, -t.monto);
      await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaOrigenId, t.monto);
      await this.periodoService.ajustarPresupuestoPorTraspaso(t.cuentaDestinoId, -t.monto);
    }

    await deleteDoc(ref);
  }
}
