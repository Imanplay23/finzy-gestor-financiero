import { Injectable } from '@angular/core';
import { Divisa } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ExchangeRateService {
  private cache = new Map<string, { rate: number; ts: number }>();
  private readonly TTL = 60 * 60 * 1000;
  private readonly STORAGE_KEY = 'finzy_tasas_cache';
  private readonly LAST_UPDATE_KEY = 'finzy_tasas_ultima_actualizacion';
  private readonly DIVISAS: Divisa[] = ['DOP', 'USD', 'EUR', 'GBP', 'MXN', 'COP'];

  async getRate(from: Divisa, to: Divisa): Promise<number> {
    if (from === to) return 1;

    const key = `${from}_${to}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.ts < this.TTL) return cached.rate;

    try {
      const url = `https://v6.exchangerate-api.com/v6/${environment.exchangeRateApiKey}/pair/${from}/${to}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error('No se pudo obtener la tasa de cambio');

      const data = await res.json();
      const rate: number = data.conversion_rate;
      this.cache.set(key, { rate, ts: Date.now() });
      this.guardarEnDisco(key, rate);
      return rate;
    } catch (e) {
      // Sin red (u otro fallo): usamos la última tasa conocida guardada en
      // disco, aunque esté vencida — mejor una conversión con tasa algo
      // desactualizada que bloquear la operación por completo estando offline.
      const ultima = this.leerDeDisco(key);
      if (ultima !== null) return ultima;
      throw e;
    }
  }

  /**
   * Descarga de una vez todas las tasas entre las divisas soportadas por la app
   * (una llamada "latest" por divisa base trae todas sus tasas destino en un
   * solo request) y las deja precargadas en caché/disco, para que el usuario
   * pueda forzar la actualización manualmente desde Configuración en vez de
   * depender de que cada pantalla dispare su propio fetch bajo demanda.
   */
  async actualizarTodas(): Promise<void> {
    await Promise.all(
      this.DIVISAS.map(async (base) => {
        const url = `https://v6.exchangerate-api.com/v6/${environment.exchangeRateApiKey}/latest/${base}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('No se pudo obtener las tasas de cambio');

        const data = await res.json();
        const tasas: Record<string, number> = data.conversion_rates ?? {};
        for (const destino of this.DIVISAS) {
          if (destino === base) continue;
          const rate = tasas[destino];
          if (typeof rate !== 'number') continue;
          const key = `${base}_${destino}`;
          this.cache.set(key, { rate, ts: Date.now() });
          this.guardarEnDisco(key, rate);
        }
      }),
    );
    localStorage.setItem(this.LAST_UPDATE_KEY, Date.now().toString());
  }

  obtenerUltimaActualizacion(): number | null {
    const v = localStorage.getItem(this.LAST_UPDATE_KEY);
    return v ? Number(v) : null;
  }

  private leerCacheDisco(): Record<string, number> {
    try {
      return JSON.parse(localStorage.getItem(this.STORAGE_KEY) ?? '{}');
    } catch {
      return {};
    }
  }

  private leerDeDisco(key: string): number | null {
    const cache = this.leerCacheDisco();
    return typeof cache[key] === 'number' ? cache[key] : null;
  }

  private guardarEnDisco(key: string, rate: number): void {
    try {
      const cache = this.leerCacheDisco();
      cache[key] = rate;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(cache));
    } catch {
      // localStorage no disponible (modo privado, cuota llena, etc.) — la
      // conversión sigue funcionando con red, solo se pierde el respaldo offline.
    }
  }
}
