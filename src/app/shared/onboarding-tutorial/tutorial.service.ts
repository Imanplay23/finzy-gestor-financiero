import { Injectable, signal } from '@angular/core';

export interface GuiaPaso {
  target: string;
  eyebrow: string;
  title: string;
  description: string;
}

export interface GuiaActiva {
  id: string;
  pasos: GuiaPaso[];
  indice: number;
  rect: { top: number; left: number; width: number; height: number };
}

const GUIAS = [
  'dashboard', 'movimientos', 'periodo', 'metas', 'pasivos', 'estadisticas', 'configuracion',
];

@Injectable({ providedIn: 'root' })
export class TutorialService {
  readonly activa = signal<GuiaActiva | null>(null);
  private opening = false;

  async mostrarSiCorresponde(id: string, pasos: GuiaPaso[]): Promise<void> {
    if (this.opening || this.activa() || this.yaVista(id) || pasos.length === 0) return;
    this.opening = true;
    try { await this.mostrar(id, pasos, 0); }
    finally { this.opening = false; }
  }

  async repetirDesdeInicio(): Promise<void> {
    for (const id of GUIAS) {
      try { localStorage.removeItem(this.clave(id)); } catch { /* Almacenamiento opcional */ }
    }
  }

  debePedirBalanceInicial(uid: string, tienePeriodo: boolean, tieneHistorial: boolean): boolean {
    const key = this.balanceKey(uid);
    try {
      const estado = localStorage.getItem(key);
      if (estado === 'completado' || estado === 'pospuesto') return false;
      if (tienePeriodo || tieneHistorial) {
        localStorage.setItem(key, 'completado');
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  completarBalanceInicial(uid: string): void {
    try { localStorage.setItem(this.balanceKey(uid), 'completado'); } catch { /* Almacenamiento opcional */ }
  }

  posponerBalanceInicial(uid: string): void {
    try { localStorage.setItem(this.balanceKey(uid), 'pospuesto'); } catch { /* Almacenamiento opcional */ }
  }

  async avanzar(): Promise<void> {
    const actual = this.activa();
    if (!actual || this.opening) return;
    if (actual.indice + 1 >= actual.pasos.length) {
      this.cerrar(true);
      return;
    }
    this.opening = true;
    try { await this.mostrar(actual.id, actual.pasos, actual.indice + 1); }
    finally { this.opening = false; }
  }

  cerrar(completada = false): void {
    const actual = this.activa();
    if (actual && completada) {
      try { localStorage.setItem(this.clave(actual.id), 'true'); } catch { /* Guía usable sin almacenamiento */ }
    }
    this.activa.set(null);
  }

  actualizarPosicion(): void {
    const actual = this.activa();
    if (!actual) return;
    const objetivo = document.querySelector<HTMLElement>(actual.pasos[actual.indice].target);
    if (!objetivo) return;
    const rect = objetivo.getBoundingClientRect();
    this.activa.set({
      ...actual,
      rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
    });
  }

  private async mostrar(id: string, pasos: GuiaPaso[], indice: number): Promise<void> {
    const paso = pasos[indice];
    const objetivo = await this.esperarObjetivo(paso.target);
    if (!objetivo) {
      this.cerrar(true);
      return;
    }
    objetivo.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    await new Promise<void>((resolve) => window.setTimeout(resolve, 280));
    const rect = objetivo.getBoundingClientRect();
    this.activa.set({
      id,
      pasos,
      indice,
      rect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
    });
  }

  private async esperarObjetivo(selector: string): Promise<HTMLElement | null> {
    for (let intento = 0; intento < 12; intento++) {
      const elemento = document.querySelector<HTMLElement>(selector);
      if (elemento && elemento.getClientRects().length > 0) return elemento;
      await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
    }
    return null;
  }

  private yaVista(id: string): boolean {
    try { return localStorage.getItem(this.clave(id)) === 'true'; } catch { return false; }
  }

  private clave(id: string): string { return `finzy.guia.${id}.v2`; }
  private balanceKey(uid: string): string { return `finzy.balance-inicial.${uid}.v1`; }
}
