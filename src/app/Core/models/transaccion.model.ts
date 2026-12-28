export interface Transaccion {
  id: string;
  cuentaId: string;
  periodoId: string;
  uid: string;
  tipo: 'gasto' | 'ingreso';
  descripcion: string;
  monto: number;
  categoriaId: string;
  fecha: string;
  hora: string;
  eliminado: boolean;
  /** Whether this movement has already been included in Cuenta.saldo. */
  saldoAplicado?: boolean;
  creadoEn: number;
  refId?: string;
  refTipo?: 'meta' | 'pasivo';
  divisaOrigen?: string;
}

export interface CategoriaGasto {
  id: string;
  nombre: string;
  icono: string;
  color: string;
}

export interface CategoriaIngreso {
  id: string;
  nombre: string;
}

export const CATEGORIAS_GASTO: CategoriaGasto[] = [
  { id: 'alimentacion', nombre: 'Alimentación', icono: 'fast-food-outline', color: '#FF6384' },
  { id: 'transporte', nombre: 'Transporte', icono: 'car-outline', color: '#36A2EB' },
  { id: 'vivienda', nombre: 'Vivienda', icono: 'home-outline', color: '#CC65FE' },
  { id: 'ocio', nombre: 'Ocio', icono: 'game-controller-outline', color: '#FF9F40' },
  { id: 'salud', nombre: 'Salud', icono: 'medkit-outline', color: '#4BC0C0' },
  { id: 'educacion', nombre: 'Educación', icono: 'school-outline', color: '#FFCE56' },
  { id: 'otros', nombre: 'Otros', icono: 'ellipsis-horizontal-outline', color: '#9966FF' },
];

export const CATEGORIAS_INGRESO: CategoriaIngreso[] = [
  { id: 'nomina', nombre: 'Nómina' },
  { id: 'honorarios', nombre: 'Honorarios' },
  { id: 'negocio', nombre: 'Negocio' },
  { id: 'transferencia', nombre: 'Transferencia' },
  { id: 'otros', nombre: 'Otros' },
];

export const DIFERENCIA_balance_ID = 'diferencia_balance';
export const CATEGORIA_DIFERENCIA_balance: CategoriaGasto = {
  id: DIFERENCIA_balance_ID,
  nombre: 'Diferencia de balance',
  icono: 'scale-outline',
  color: '#8c8c8c',
};
