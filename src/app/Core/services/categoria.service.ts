import { Injectable, inject, signal, computed } from '@angular/core';
import {
  Firestore, collection, collectionData, getDocs,
  doc, addDoc, updateDoc, deleteDoc, query, orderBy, writeBatch,
} from '@angular/fire/firestore';
import { Subscription } from 'rxjs';
import { AuthService } from './auth.service';
import { GuestStorageService } from './guest-storage.service';
import { CATEGORIAS_GASTO, CATEGORIAS_INGRESO, CATEGORIA_DIFERENCIA_balance } from '../models';

export interface CategoriaDoc {
  id: string;
  uid: string;
  tipo: 'gasto' | 'ingreso';
  nombre: string;
  icono: string;
  color: string;
  protegida: boolean;
  especial?: 'diferencia_balance' | 'meta_ahorro' | 'pago_pasivo';
  creadoEn: number;
}

export const MAX_CATEGORIAS = 20;

export const COLORES_CATEGORIA: string[] = [
  '#FF6384', '#36A2EB', '#CC65FE', '#FF9F40', '#4BC0C0',
  '#FFCE56', '#9966FF', '#2dd36f', '#eb445a', '#8c8c8c',
];

@Injectable({ providedIn: 'root' })
export class CategoriaService {
  private firestore = inject(Firestore);
  private authService = inject(AuthService);
  private guestStorage = inject(GuestStorageService);

  private _categorias = signal<CategoriaDoc[]>([]);

  readonly categoriasGasto = computed(() =>
    this._categorias().filter((c) => c.tipo === 'gasto' && !c.especial));
  readonly categoriasIngreso = computed(() =>
    this._categorias().filter((c) => c.tipo === 'ingreso'));
  readonly categoriaDiferenciabalance = computed(() =>
    this._categorias().find((c) => c.especial === 'diferencia_balance'));
  readonly categoriaMetaAhorro = computed(() =>
    this._categorias().find((c) => c.especial === 'meta_ahorro'));
  readonly categoriaPagoPasivo = computed(() =>
    this._categorias().find((c) => c.especial === 'pago_pasivo'));

  private sub?: Subscription;
  private sembrando = false;

  iniciar(): void {
    if (this.authService.esInvitado()) {
      this.iniciarLocal();
      return;
    }

    this.sub?.unsubscribe();
    const uid = this.authService.uid;
    if (!uid) return;

    const ref = collection(this.firestore, `usuarios/${uid}/categorias`);
    const q = query(ref, orderBy('creadoEn', 'asc'));

    // El listener en tiempo real SOLO refleja datos, nunca decide sembrar
    // defaults — un snapshot desde caché offline puede llegar vacío antes de
    // sincronizar con el servidor, y sembrar ahí duplicaba las categorías en
    // cuanto llegaban las reales. Sembrar se resuelve aparte con una lectura
    // única y autoritativa (ver asegurarDefaults).
    this.sub = collectionData(q, { idField: 'id' }).subscribe((data) => {
      this._categorias.set(data as CategoriaDoc[]);
    });

    this.asegurarDefaults(uid);
  }

  /** Siembra las categorías por defecto solo si, tras una lectura directa al
   *  servidor, la colección está realmente vacía — nunca a partir de un
   *  snapshot reactivo que pudo venir de una caché desactualizada. */
  private async asegurarDefaults(uid: string): Promise<void> {
    if (this.sembrando) return;
    this.sembrando = true;
    try {
      const ref = collection(this.firestore, `usuarios/${uid}/categorias`);
      const snap = await getDocs(ref);
      if (snap.empty) {
        await this.sembrarDefaults(uid);
      }
    } finally {
      this.sembrando = false;
    }
  }

  detener(): void {
    this.sub?.unsubscribe();
    this.sub = undefined;
    this._categorias.set([]);
  }

  async agregar(tipo: 'gasto' | 'ingreso', nombre: string, icono: string, color: string): Promise<void> {
    const actuales = tipo === 'gasto' ? this.categoriasGasto() : this.categoriasIngreso();
    if (actuales.length >= MAX_CATEGORIAS) {
      throw new Error(`Máximo ${MAX_CATEGORIAS} categorías de ${tipo === 'gasto' ? 'gastos' : 'ingresos'}`);
    }

    if (this.authService.esInvitado()) {
      this.guestStorage.add<Omit<CategoriaDoc, 'id'>>('categorias', {
        uid: 'guest', tipo, nombre, icono, color, protegida: false, creadoEn: Date.now(),
      });
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = collection(this.firestore, `usuarios/${uid}/categorias`);
    addDoc(ref, { uid, tipo, nombre, icono, color, protegida: false, creadoEn: Date.now() })
      .catch((e) => console.error('Error al guardar categoría:', e));
  }

  async editar(id: string, datos: Partial<Pick<CategoriaDoc, 'nombre' | 'icono' | 'color'>>): Promise<void> {
    if (this.authService.esInvitado()) {
      this.guestStorage.update('categorias', id, datos as Record<string, unknown>);
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/categorias/${id}`);
    updateDoc(ref, datos).catch((e) => console.error('Error al editar categoría:', e));
  }

  async eliminar(id: string): Promise<void> {
    const cat = this._categorias().find((c) => c.id === id);
    if (cat?.protegida) throw new Error('Esta categoría no se puede eliminar');

    if (this.authService.esInvitado()) {
      this.guestStorage.remove('categorias', id);
      this.refrescarLocal();
      return;
    }

    const uid = this.authService.uid!;
    const ref = doc(this.firestore, `usuarios/${uid}/categorias/${id}`);
    deleteDoc(ref).catch((e) => console.error('Error al eliminar categoría:', e));
  }

  nombrePorId(id: string): string {
    const NOMBRES: Record<string, string> = {
      meta_ahorro: 'Ahorro / Meta',
      pago_pasivo: 'Pago de deuda',
      diferencia_balance: 'Diferencia de balance',
    };
    return this._categorias().find((c) => c.id === id)?.nombre ?? NOMBRES[id] ?? id;
  }

  colorPorId(id: string): string {
    const COLORES: Record<string, string> = {
      meta_ahorro: '#6c63ff',
      pago_pasivo: '#ffc409',
      diferencia_balance: '#8c8c8c',
    };
    return this._categorias().find((c) => c.id === id)?.color ?? COLORES[id] ?? '#9966FF';
  }

  /** Devuelve un icono válido y corrige iconos antiguos de categorías predeterminadas. */
  iconoPresentacion(categoria: CategoriaDoc): string {
    if (categoria.especial === 'diferencia_balance') return 'scale-outline';
    if (categoria.nombre.trim().toLocaleLowerCase() === 'transporte'
      && categoria.icono === 'airplane-outline') return 'car-outline';
    return categoria.icono || 'pricetag-outline';
  }

  private iniciarLocal(): void {
    const cats = this.guestStorage.getAll<CategoriaDoc>('categorias');
    if (cats.length === 0) {
      this.sembrarDefaultsLocal();
    } else {
      this._categorias.set(cats);
    }
  }

  private refrescarLocal(): void {
    this._categorias.set(this.guestStorage.getAll<CategoriaDoc>('categorias'));
  }

  private sembrarDefaultsLocal(): void {
    let t = Date.now();
    const add = (item: Omit<CategoriaDoc, 'id'>) => this.guestStorage.add('categorias', item);

    for (const c of CATEGORIAS_GASTO) {
      add({ uid: 'guest', tipo: 'gasto', nombre: c.nombre, icono: c.icono, color: c.color,
        protegida: c.id === 'otros', creadoEn: t++ });
    }
    add({ uid: 'guest', tipo: 'gasto', nombre: CATEGORIA_DIFERENCIA_balance.nombre,
      icono: CATEGORIA_DIFERENCIA_balance.icono, color: CATEGORIA_DIFERENCIA_balance.color,
      protegida: true, especial: 'diferencia_balance', creadoEn: t++ });
    add({ uid: 'guest', tipo: 'gasto', nombre: 'Ahorro / Meta',
      icono: 'trophy-outline', color: '#6c63ff',
      protegida: true, especial: 'meta_ahorro', creadoEn: t++ });
    add({ uid: 'guest', tipo: 'gasto', nombre: 'Pago de deuda',
      icono: 'card-outline', color: '#ffc409',
      protegida: true, especial: 'pago_pasivo', creadoEn: t++ });
    for (const c of CATEGORIAS_INGRESO) {
      add({ uid: 'guest', tipo: 'ingreso', nombre: c.nombre, icono: 'cash-outline', color: '#2dd36f',
        protegida: c.id === 'otros', creadoEn: t++ });
    }

    this.refrescarLocal();
  }

  private async sembrarDefaults(uid: string): Promise<void> {
    const ref = collection(this.firestore, `usuarios/${uid}/categorias`);
    const batch = writeBatch(this.firestore);
    let t = Date.now();

    for (const c of CATEGORIAS_GASTO) {
      batch.set(doc(ref), {
        uid, tipo: 'gasto', nombre: c.nombre, icono: c.icono, color: c.color,
        protegida: c.id === 'otros', creadoEn: t++,
      });
    }
    batch.set(doc(ref), {
      uid, tipo: 'gasto', nombre: CATEGORIA_DIFERENCIA_balance.nombre,
      icono: CATEGORIA_DIFERENCIA_balance.icono, color: CATEGORIA_DIFERENCIA_balance.color,
      protegida: true, especial: 'diferencia_balance', creadoEn: t++,
    });
    batch.set(doc(ref), {
      uid, tipo: 'gasto', nombre: 'Ahorro / Meta',
      icono: 'trophy-outline', color: '#6c63ff',
      protegida: true, especial: 'meta_ahorro', creadoEn: t++,
    });
    batch.set(doc(ref), {
      uid, tipo: 'gasto', nombre: 'Pago de deuda',
      icono: 'card-outline', color: '#ffc409',
      protegida: true, especial: 'pago_pasivo', creadoEn: t++,
    });
    for (const c of CATEGORIAS_INGRESO) {
      batch.set(doc(ref), {
        uid, tipo: 'ingreso', nombre: c.nombre, icono: 'cash-outline', color: '#2dd36f',
        protegida: c.id === 'otros', creadoEn: t++,
      });
    }

    await batch.commit();
  }
}
