import { Pipe, PipeTransform, inject } from '@angular/core';
import { AuthService } from '../services/auth.service';
import { CuentaService } from '../services/cuenta.service';

@Pipe({ name: 'appCurrency', standalone: true, pure: false })
export class AppCurrencyPipe implements PipeTransform {
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);

  transform(value: number | null | undefined, divisaOverride?: string, abreviar = true): string {
    if (value == null) return '';
    const divisa = divisaOverride
      ?? this.cuentaService.cuentaActiva()?.divisa
      ?? this.authService.usuario()?.divisa
      ?? 'DOP';
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    const symbol = this.getSymbol(divisa);
    
    if (abreviar && abs >= 1_000_000) {
      return `${sign}${symbol}${(abs / 1_000_000).toLocaleString('es-DO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}M`;
    }
    if (abreviar && abs >= 10_000) {
      return `${sign}${symbol}${(abs / 1_000).toLocaleString('es-DO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}K`;
    }
    return new Intl.NumberFormat('es-DO', {
      style: 'currency',
      currency: divisa,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  private getSymbol(divisa: string): string {
    const symbols: Record<string, string> = {
      DOP: 'RD$', USD: '$', EUR: '€', GBP: '£', MXN: 'MX$', COP: 'COL$',
    };
    return symbols[divisa] ?? divisa + ' ';
  }
}
