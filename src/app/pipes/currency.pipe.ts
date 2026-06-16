import { Pipe, PipeTransform, inject } from '@angular/core';
import { AuthService } from '../services/auth.service';

@Pipe({ name: 'appCurrency', standalone: true, pure: false })
export class AppCurrencyPipe implements PipeTransform {
  private authService = inject(AuthService);

  transform(value: number | null | undefined): string {
    if (value == null) return '';
    const divisa = this.authService.usuario()?.divisa ?? 'DOP';
    return new Intl.NumberFormat('es-DO', {
      style: 'currency',
      currency: divisa,
      minimumFractionDigits: 2,
    }).format(value);
  }
}
