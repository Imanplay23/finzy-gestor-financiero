import { Injectable } from '@angular/core';

export type GuestKey =
  | 'cuentas' | 'categorias' | 'periodos'
  | 'transacciones' | 'traspasos' | 'metas' | 'pasivos';

const STORE: Record<GuestKey, string> = {
  cuentas:       'finzy-g-cuentas',
  categorias:    'finzy-g-categorias',
  periodos:      'finzy-g-periodos',
  transacciones: 'finzy-g-transacciones',
  traspasos:     'finzy-g-traspasos',
  metas:         'finzy-g-metas',
  pasivos:       'finzy-g-pasivos',
};

@Injectable({ providedIn: 'root' })
export class GuestStorageService {

  getAll<T>(key: GuestKey): T[] {
    try {
      return JSON.parse(localStorage.getItem(STORE[key]) ?? '[]') as T[];
    } catch {
      return [];
    }
  }

  // Adds an item with a new UUID and returns the generated id
  add<T extends object>(key: GuestKey, item: T): string {
    const id = crypto.randomUUID();
    const items = this.getAll<T & { id: string }>(key);
    items.push({ ...item, id } as T & { id: string });
    this.save(key, items);
    return id;
  }

  update(key: GuestKey, id: string, data: Record<string, unknown>): void {
    const items = this.getAll<Record<string, unknown>>(key);
    const idx = items.findIndex(i => i['id'] === id);
    if (idx >= 0) {
      items[idx] = { ...items[idx], ...data };
      this.save(key, items);
    }
  }

  remove(key: GuestKey, id: string): void {
    const items = this.getAll<{ id: string }>(key).filter(i => i.id !== id);
    this.save(key, items);
  }

  hasData(): boolean {
    return (Object.keys(STORE) as GuestKey[]).some(k => this.getAll(k).length > 0);
  }

  clear(): void {
    Object.values(STORE).forEach(k => localStorage.removeItem(k));
  }

  exportAll(): Record<GuestKey, unknown[]> {
    return {
      cuentas:       this.getAll('cuentas'),
      categorias:    this.getAll('categorias'),
      periodos:      this.getAll('periodos'),
      transacciones: this.getAll('transacciones'),
      traspasos:     this.getAll('traspasos'),
      metas:         this.getAll('metas'),
      pasivos:       this.getAll('pasivos'),
    };
  }

  private save(key: GuestKey, items: unknown[]): void {
    localStorage.setItem(STORE[key], JSON.stringify(items));
  }
}
