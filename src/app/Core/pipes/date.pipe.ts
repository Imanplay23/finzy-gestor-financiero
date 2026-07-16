import { Pipe, PipeTransform } from '@angular/core';

/**
 * Pipe para formatear fechas al estilo dominicano.
 *
 * Uso en template:
 *   {{ fecha | fechaDominicana }}                → 08/07/2026
 *   {{ fecha | fechaDominicana:'largo' }}         → 8 de julio de 2026
 *   {{ fecha | fechaDominicana:'corto' }}         → 8 jul 2026
 *   {{ fecha | fechaDominicana:'completo' }}      → miércoles, 8 de julio de 2026
 *   {{ fecha | fechaDominicana:'hora' }}          → 08/07/2026 3:45 p.m.
 *   {{ fecha | fechaDominicana:'relativo' }}      → hace 2 días / hoy / mañana
 */
@Pipe({
  name: 'fechaDominicana',
  standalone: true, // quítalo si tu proyecto usa NgModules en vez de standalone
})
export class FechaDominicanaPipe implements PipeTransform {
  private readonly meses = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
  ];

  private readonly mesesCortos = [
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
  ];

  private readonly dias = [
    'domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado',
  ];

  transform(
    value: Date | string | number | null | undefined,
    formato: 'corto' | 'medio' | 'largo' | 'completo' | 'hora' | 'relativo' = 'medio'
  ): string {
    if (value === null || value === undefined || value === '') return '';

    const fecha = value instanceof Date ? value : new Date(value);

    if (isNaN(fecha.getTime())) return '';

    const dia = fecha.getDate();
    const diaSemana = fecha.getDay();
    const mes = fecha.getMonth();
    const anio = fecha.getFullYear();
    const diaStr = String(dia).padStart(2, '0');
    const mesStr = String(mes + 1).padStart(2, '0');

    switch (formato) {
      case 'corto':
        return `${dia} ${this.mesesCortos[mes]} ${anio}`;

      case 'largo':
        return `${dia} de ${this.meses[mes]} de ${anio}`;

      case 'completo':
        return `${this.dias[diaSemana]}, ${dia} de ${this.meses[mes]} de ${anio}`;

      case 'hora':
        return `${diaStr}/${mesStr}/${anio} ${this.formatearHora(fecha)}`;

      case 'relativo':
        return this.formatearRelativo(fecha);

      case 'medio':
      default:
        return `${diaStr}/${mesStr}/${anio}`;
    }
  }

  private formatearHora(fecha: Date): string {
    let horas = fecha.getHours();
    const minutos = String(fecha.getMinutes()).padStart(2, '0');
    const ampm = horas >= 12 ? 'p.m.' : 'a.m.';
    horas = horas % 12;
    horas = horas === 0 ? 12 : horas;
    return `${horas}:${minutos} ${ampm}`;
  }

  private formatearRelativo(fecha: Date): string {
    const ahora = new Date();
    const hoyInicio = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
    const fechaInicio = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());

    const diffMs = fechaInicio.getTime() - hoyInicio.getTime();
    const diffDias = Math.round(diffMs / (1000 * 60 * 60 * 24));

    if (diffDias === 0) return 'hoy';
    if (diffDias === 1) return 'mañana';
    if (diffDias === -1) return 'ayer';
    if (diffDias > 1 && diffDias <= 6) return `en ${diffDias} días`;
    if (diffDias < -1 && diffDias >= -6) return `hace ${Math.abs(diffDias)} días`;

    // Si ya pasó más de una semana, mostramos fecha corta
    return this.transform(fecha, 'corto');
  }
}