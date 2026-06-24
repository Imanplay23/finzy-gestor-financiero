import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, query, where, orderBy,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Transaccion } from '../models';
import { AuthService } from './auth.service';
import { CuentaService } from './cuenta.service';

const MAX_ELIMINADOS = 20;

@Injectable({ providedIn: 'root' })
export class TransaccionService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);

  private _transacciones = signal<Transaccion[]>([]);
  private _eliminados = signal<Transaccion[]>([]);

  readonly transacciones = this._transacciones.asReadonly();
  readonly eliminados = this._eliminados.asReadonly();

  readonly gastosCuentaActiva = computed(() => {
    const cuentaId = this.cuentaService.cuentaActiva()?.id;
    return this._transacciones().filter(
      (t) => t.tipo === 'gasto' && t.cuentaId === cuentaId && !t.eliminado
    );
  });

  readonly ingresosCuentaActiva = computed(() => {
    const cuentaId = this.cuentaService.cuentaActiva()?.id;
    return this._transacciones().filter(
      (t) => t.tipo === 'ingreso' && t.cuentaId === cuentaId && !t.eliminado
    );
  });

  readonly gastosPeriodoActivo = computed(() => {
    return this.gastosCuentaActiva();
  });

  readonly totalGastadoPeriodo = computed(() =>
    this.gastosPeriodoActivo().reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalIngresadoPeriodo = computed(() =>
    this.ingresosCuentaActiva().reduce((acc, t) => acc + t.monto, 0)
  );

  readonly gastosPorCategoria = computed(() => {
    const mapa: Record<string, number> = {};
    for (const t of this.gastosPeriodoActivo()) {
      mapa[t.categoriaId] = (mapa[t.categoriaId] ?? 0) + t.monto;
    }
    return mapa;
  });

  readonly totalTodasCuentas = computed(() =>
    this._transacciones()
      .filter((t) => t.tipo === 'gasto' && !t.eliminado)
      .reduce((acc, t) => acc + t.monto, 0)
  );

  readonly totalPorCuenta = computed(() => {
    const mapa: Record<string, number> = {};
    this._transacciones()
      .filter((t) => t.tipo === 'gasto' && !t.eliminado)
      .forEach((t) => {
        mapa[t.cuentaId] = (mapa[t.cuentaId] ?? 0) + t.monto;
      });
    return mapa;
  });

  private sub?: Subscription;

  iniciar(periodoId: string): void {
    this.sub?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    const q = query(ref,
      where('periodoId', '==', periodoId),
      orderBy('creadoEn', 'desc'),
    );

    this.sub = collectionData(q, { idField: 'id' }).subscribe((data) => {
      const todas = data as Transaccion[];
      this._transacciones.set(todas.filter((t) => !t.eliminado));
      this._eliminados.set(todas.filter((t) => t.eliminado).slice(0, MAX_ELIMINADOS));
    });
  }

  detener(): void {
    this.sub?.unsubscribe();
    this._transacciones.set([]);
    this._eliminados.set([]);
  }

  async agregar(datos: Omit<Transaccion, 'id' | 'uid' | 'cuentaId' | 'creadoEn' | 'eliminado'>): Promise<string> {
    const uid = this.authService.uid!;
    const cuentaId = this.cuentaService.cuentaActiva()!.id;

    const nueva: Omit<Transaccion, 'id'> = {
      ...datos,
      uid,
      cuentaId,
      eliminado: false,
      creadoEn: Date.now(),
    };

    const ref = collection(this.firestore, `usuarios/${uid}/transacciones`);
    const docRef = await addDoc(ref, nueva);
    return docRef.id;
  }

  async editar(transaccion: Transaccion): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${transaccion.id}`);
    const { id, ...datos } = transaccion;
    await updateDoc(ref, datos);
  }

  async eliminar(id: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${id}`);
    await updateDoc(ref, { eliminado: true });
  }

  async restaurar(id: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/transacciones/${id}`);
    await updateDoc(ref, { eliminado: false });
  }

  horaFormateada(): string {
    const ahora = new Date();
    const h = ahora.getHours();
    const m = ahora.getMinutes().toString().padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${m} ${ampm}`;
  }

  horaInputA12h(horaInput: string): string {
    const [hh, mm] = horaInput.split(':');
    const h = parseInt(hh);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${mm} ${ampm}`;
  }

  hora12aInput(hora12: string): string {
    const [time, ampm] = hora12.split(' ');
    let [hh, mm] = time.split(':').map(Number);
    if (ampm === 'PM' && hh !== 12) hh += 12;
    if (ampm === 'AM' && hh === 12) hh = 0;
    return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
  }
}
