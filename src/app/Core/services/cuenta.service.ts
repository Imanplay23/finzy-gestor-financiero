import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, deleteDoc, query, where, orderBy,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Cuenta } from '../models';
import { AuthService } from './auth.service';

const MAX_CUENTAS = 5;

@Injectable({ providedIn: 'root' })
export class CuentaService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);

  readonly cuentas = signal<Cuenta[]>([]);
  readonly cuentaActiva = signal<Cuenta | null>(null);

  private sub?: Subscription;

  iniciar(): void {
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/cuentas`);
    const q = query(ref, orderBy('creadoEn', 'asc'));

    let primeraVez = true;
    this.sub = collectionData(q, { idField: 'id' }).subscribe((data) => {
      const cuentas = data as Cuenta[];
      if (primeraVez && cuentas.length === 0) {
        primeraVez = false;
        this.crear({
          nombre: 'Principal', icono: 'wallet', color: '#6c63ff',
          saldo: 0
        });
        return;
      }
      primeraVez = false;
      this.cuentas.set(cuentas);
      if (!this.cuentaActiva() && cuentas.length > 0) {
        this.cuentaActiva.set(cuentas[0]);
      }
    });
  }

  detener(): void {
    this.sub?.unsubscribe();
  }

  seleccionarCuenta(cuenta: Cuenta): void {
    this.cuentaActiva.set(cuenta);
  }

  async crear(datos: Omit<Cuenta, 'id' | 'uid' | 'creadoEn'>): Promise<string> {
    const uid = this.authService.uid!;
    if (this.cuentas().length >= MAX_CUENTAS) {
      throw new Error(`Máximo ${MAX_CUENTAS} cuentas permitidas`);
    }

    const ref = collection(this.firestore, `usuarios/${uid}/cuentas`);
    const nueva = { ...datos, saldo: datos.saldo ?? 0, uid, creadoEn: Date.now() };
    const docRef = await addDoc(ref, nueva);
    return docRef.id;
  }

  async actualizarSaldo(id: string, delta: number): Promise<void> {
    const uid = this.authService.uid!;
    const cuenta = this.cuentas().find((c) => c.id === id);
    if (!cuenta) return;
    const nuevoSaldo = (cuenta.saldo ?? 0) + delta;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    await updateDoc(ref, { saldo: nuevoSaldo });
  }

  async actualizar(id: string, datos: Partial<Pick<Cuenta, 'nombre' | 'icono' | 'color'>>): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    await updateDoc(ref, datos);
  }

  async eliminar(id: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    await deleteDoc(ref);
    if (this.cuentaActiva()?.id === id) {
      const restantes = this.cuentas().filter((c) => c.id !== id);
      this.cuentaActiva.set(restantes[0] ?? null);
    }
  }
}
