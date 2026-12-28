import { TipoPeriodo } from './usuario.model';
import { Transaccion } from './transaccion.model';

export interface Periodo {
  id: string;
  cuentaId: string;
  uid: string;
  tipo: TipoPeriodo;
  fechaInicio: string;
  fechaFin: string;
  presupuesto: number;
  /** Límites opcionales por categoría para este periodo. */
  presupuestosCategoria?: Record<string, number>;
  /** Idempotency keys for transfer budget adjustments queued offline. */
  ajustesTraspaso?: string[];
  activo: boolean;
  totalGastado?: number;
  totalIngresado?: number;
  creadoEn: number;
}

export interface PeriodoCerrado extends Periodo {
  activo: false;
  totalGastado: number;
  totalIngresado: number;
  gastos: Transaccion[];
  ingresos: Transaccion[];
}
