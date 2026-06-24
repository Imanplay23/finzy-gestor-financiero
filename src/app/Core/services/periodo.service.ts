import { Injectable, inject, signal } from '@angular/core';
import {
  Firestore, collection, collectionData,
  doc, addDoc, updateDoc, query, where, orderBy, limit, getDocs,
} from '@angular/fire/firestore';
import { Periodo, TipoPeriodo } from '../models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class PeriodoService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);

  readonly periodoActivo = signal<Periodo | null>(null); // WritableSignal — DatabaseService lo resetea en logout
  readonly historial = signal<Periodo[]>([]);

  async cargarPeriodoActivo(cuentaId: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref,
      where('cuentaId', '==', cuentaId),
      where('activo', '==', true),
      limit(1),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const data = snap.docs[0].data() as Periodo;
      this.periodoActivo.set({ ...data, id: snap.docs[0].id });
    } else {
      this.periodoActivo.set(null);
    }
  }

  async cargarHistorial(cuentaId: string): Promise<void> {
    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref,
      where('cuentaId', '==', cuentaId),
      where('activo', '==', false),
      orderBy('creadoEn', 'desc'),
    );
    const snap = await getDocs(q);
    this.historial.set(snap.docs.map((d) => ({ ...d.data(), id: d.id } as Periodo)));
  }

  async crear(cuentaId: string, presupuesto: number, tipo: TipoPeriodo): Promise<string> {
    const uid = this.authService.uid!;
    const fechaInicio = this.hoy();
    const fechaFin = this.calcularFechaFin(fechaInicio, tipo);

    const nuevo: Omit<Periodo, 'id'> = {
      cuentaId,
      uid,
      tipo,
      fechaInicio,
      fechaFin,
      presupuesto,
      activo: true,
      creadoEn: Date.now(),
    };

    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const docRef = await addDoc(ref, nuevo);
    this.periodoActivo.set({ ...nuevo, id: docRef.id });
    return docRef.id;
  }

  async cerrar(periodo: Periodo, totalGastado: number, totalIngresado: number): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/periodos/${periodo.id}`);
    await updateDoc(ref, {
      activo: false,
      totalGastado,
      totalIngresado,
      creadoEn: Date.now(),
    });
    this.periodoActivo.set(null);
  }

  async ajustarPresupuestoPorTraspaso(cuentaId: string, delta: number): Promise<void> {
    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/periodos`);
    const q = query(ref, where('cuentaId', '==', cuentaId), where('activo', '==', true), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return;

    const periodoDoc = snap.docs[0];
    const datos = periodoDoc.data() as Periodo;
    const nuevo = (datos.presupuesto ?? 0) + delta;
    await updateDoc(periodoDoc.ref, { presupuesto: nuevo });

    // Actualizar signal local si es el periodo actualmente activo
    const actual = this.periodoActivo();
    if (actual?.id === periodoDoc.id) {
      this.periodoActivo.set({ ...actual, presupuesto: nuevo });
    }
  }

  async actualizarPresupuesto(periodoId: string, presupuesto: number): Promise<void> {
    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/periodos/${periodoId}`);
    await updateDoc(ref, { presupuesto });
    const actual = this.periodoActivo();
    if (actual?.id === periodoId) {
      this.periodoActivo.set({ ...actual, presupuesto });
    }
  }

  porcentajeGastado(gastado: number, presupuesto: number): number {
    if (presupuesto <= 0) return 0;
    return Math.min((gastado / presupuesto) * 100, 100);
  }

  private hoy(): string {
    return new Date().toISOString().split('T')[0];
  }

  private calcularFechaFin(inicio: string, tipo: TipoPeriodo): string {
    const fecha = new Date(inicio + 'T00:00:00');
    if (tipo === 'mensual') fecha.setMonth(fecha.getMonth() + 1);
    else if (tipo === 'quincenal') fecha.setDate(fecha.getDate() + 14);
    else fecha.setDate(fecha.getDate() + 6);
    fecha.setDate(fecha.getDate() - 1);
    return fecha.toISOString().split('T')[0];
  }
}
