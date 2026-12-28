import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  orderBy,
  getDocs,
  writeBatch,
  increment,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { Cuenta } from '../models';
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';

const round = (n: number) => Math.round(n * 100) / 100;

@Injectable({ providedIn: 'root' })
export class CuentaService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);

  readonly cuentas = signal<Cuenta[]>([]);
  readonly cuentaActiva = signal<Cuenta | null>(null);

  private sub?: Subscription;

  iniciar(): void {
    if (this.authService.esInvitado()) {
      this.iniciarLocal();
      return;
    }

    this.sub?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/cuentas`);
    const q = query(ref, orderBy('creadoEn', 'asc'));

    let primeraVez = true;
    this.sub = collectionData(q, { idField: 'id' }).subscribe((data) => {
      const cuentas = data as Cuenta[];
      const cuentasProcesadas = cuentas.map((c) => ({
        ...c,
        divisa: c.divisa ?? this.authService.usuario()?.divisa ?? 'DOP',
      }));
      if (primeraVez && cuentas.length === 0) {
        primeraVez = false;
        this.crear({
          nombre: 'Principal',
          icono: 'wallet',
          color: '#6c63ff',
          saldo: 0,
          divisa: this.authService.usuario()?.divisa ?? 'DOP',
        });
        return;
      }
      primeraVez = false;
      this.cuentas.set(cuentasProcesadas);
      if (!this.cuentaActiva() && cuentasProcesadas.length > 0) {
        this.cuentaActiva.set(cuentasProcesadas[0]);
      }
    });
  }

  detener(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    this.cuentas.set([]);
    this.cuentaActiva.set(null);
  }

  seleccionarCuenta(cuenta: Cuenta): void {
    this.cuentaActiva.set(cuenta);
  }

  async crear(datos: Omit<Cuenta, 'id' | 'uid' | 'creadoEn'>): Promise<string> {
    if (this.authService.esInvitado()) {
      const nueva = {
        ...datos,
        saldo: datos.saldo ?? 0,
        uid: 'guest',
        creadoEn: Date.now(),
      };
      const id = this.guestStorage.add<typeof nueva>('cuentas', nueva);
      this.refrescarLocal();
      return id;
    }

    

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/cuentas`);
    const nueva = {
      ...datos,
      saldo: datos.saldo ?? 0,
      uid,
      creadoEn: Date.now(),
    };
    // El id se genera en el cliente (sin red) para no depender de la
    // confirmación del servidor: offline, esa confirmación no llega hasta
    // reconectar y dejaría el guardado colgado indefinidamente. El dato ya
    // queda aplicado al caché local de Firestore de inmediato.
    const nuevaRef = doc(ref);
    setDoc(nuevaRef, nueva).catch((e) => console.error('Error al guardar cuenta:', e));
    return nuevaRef.id;
  }

  async actualizarSaldo(id: string, delta: number): Promise<void> {
    if (this.authService.esInvitado()) {
      const cuenta = this.guestStorage
        .getAll<Cuenta>('cuentas')
        .find((c) => c.id === id);
      if (!cuenta) return;
      this.guestStorage.update('cuentas', id, {
        saldo: (cuenta.saldo ?? 0) + delta,
      });
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    // A field increment avoids overwriting a newer balance with a stale value
    // when multiple queued offline updates are synchronized later.
    void updateDoc(ref, { saldo: increment(delta) })
      .catch((e) => console.error('Error al sincronizar saldo:', e));
  }

  async actualizar(
    id: string,
    datos: Partial<Pick<Cuenta, 'nombre' | 'icono' | 'color' | 'divisa'>>,
  ): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('cuentas', id, datos as Record<string, unknown>);
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    updateDoc(ref, datos).catch((e) => console.error('Error al actualizar cuenta:', e));
  }

  async actualizarConDivisa(
    id: string,
    datos: Partial<Pick<Cuenta, 'nombre' | 'icono' | 'color' | 'divisa'>>,
    nuevoSaldo: number,
  ): Promise<void> {
    const payload = { ...datos, saldo: nuevoSaldo };
    if (this.authService.esInvitado()) {
      this.guestStorage.update('cuentas', id, payload as Record<string, unknown>);
      this.refrescarLocal();
      return;
    }
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    updateDoc(ref, payload).catch((e) => console.error('Error al actualizar cuenta:', e));
  }

  async eliminar(id: string): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.remove('cuentas', id);
      const restantes = this.guestStorage.getAll<Cuenta>('cuentas');
      this.cuentas.set(restantes);
      if (this.cuentaActiva()?.id === id) {
        this.cuentaActiva.set(restantes[0] ?? null);
      }
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/cuentas/${id}`);
    deleteDoc(ref).catch((e) => console.error('Error al eliminar cuenta:', e));
    if (this.cuentaActiva()?.id === id) {
      const restantes = this.cuentas().filter((c) => c.id !== id);
      this.cuentaActiva.set(restantes[0] ?? null);
    }
  }

  /**
   * Convierte los saldos de TODAS las cuentas a `nuevaDivisa`.
   * `factoresPorDivisa` es un mapa { divisaOrigen: tasaHaciaNuevaDivisa } — cada cuenta
   * usa el factor correspondiente a SU PROPIA divisa actual, nunca un factor único global.
   * Una cuenta cuya divisa ya sea `nuevaDivisa` usa factor 1 (no se altera su saldo).
   */
  async convertirMontos(factoresPorDivisa: Record<string, number>, nuevaDivisa: string): Promise<void> {
    const factorPara = (divisa: string) => divisa === nuevaDivisa ? 1 : (factoresPorDivisa[divisa] ?? 1);

    if (this.authService.esInvitado()) {
      const cuentas = this.guestStorage.getAll<Cuenta>('cuentas');
      for (const c of cuentas) {
        const factor = factorPara(c.divisa ?? 'DOP');
        this.guestStorage.update('cuentas', c.id, {
          saldo: round(c.saldo * factor),
          divisa: nuevaDivisa,
        });
      }
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/cuentas`);
    const snap = await getDocs(ref);
    if (snap.empty) return;
    const batch = writeBatch(this.firestore);
    snap.docs.forEach((d) => {
      const divisaActual = (d.data()['divisa'] ?? 'DOP') as string;
      const factor = factorPara(divisaActual);
      const saldo = round((d.data()['saldo'] ?? 0) * factor);
      batch.update(d.ref, {
        saldo,
        divisa: nuevaDivisa,
      });
    });
    await batch.commit();
  }

  private iniciarLocal(): void {
    let cuentas = this.guestStorage.getAll<Cuenta>('cuentas');
    if (cuentas.length === 0) {
      // Seed default account for new guest
      const id = this.guestStorage.add('cuentas', {
        nombre: 'Principal',
        icono: 'wallet',
        color: '#6c63ff',
        saldo: 0,
        uid: 'guest',
        creadoEn: Date.now(),
        divisa: 'DOP',
      });
      cuentas = this.guestStorage.getAll<Cuenta>('cuentas');
    }
    this.cuentas.set(cuentas);
    if (!this.cuentaActiva() && cuentas.length > 0) {
      this.cuentaActiva.set(cuentas[0]);
    }
  }

  private refrescarLocal(): void {
    const cuentas = this.guestStorage.getAll<Cuenta>('cuentas');
    this.cuentas.set(cuentas);
    // Keep cuentaActiva in sync if it was updated
    const activa = this.cuentaActiva();
    if (activa) {
      const actualizada = cuentas.find((c) => c.id === activa.id);
      if (actualizada) this.cuentaActiva.set(actualizada);
    }
  }
}
