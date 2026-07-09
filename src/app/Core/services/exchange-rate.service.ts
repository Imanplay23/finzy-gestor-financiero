import { Injectable } from '@angular/core';
import { Divisa } from '../models';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class ExchangeRateService {
  private cache = new Map<string, { rate: number; ts: number }>();
  private readonly TTL = 60 * 60 * 1000;

  async getRate(from: Divisa, to: Divisa): Promise<number> {
    if (from === to) return 1;

    const key = `${from}_${to}`;
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.ts < this.TTL) return cached.rate;

    const url = `https://v6.exchangerate-api.com/v6/${environment.exchangeRateApiKey}/pair/${from}/${to}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('No se pudo obtener la tasa de cambio');

    const data = await res.json();
    const rate: number = data.conversion_rate;
    this.cache.set(key, { rate, ts: Date.now() });
    return rate;
  }
}
