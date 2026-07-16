import { Divisa } from '../models/usuario.model'

export interface Cuenta {
  id: string;
  uid: string;
  nombre: string;
  divisa: Divisa;
  icono: IconoCuenta;
  color: string;
  saldo: number;
  creadoEn: number;
}

export type IconoCuenta =
  | 'wallet'
  | 'card'
  | 'cash'
  | 'business'
  | 'phone-portrait'
  | 'briefcase'
  | 'home'
  | 'car';

export const ICONOS_CUENTA: { id: IconoCuenta; label: string }[] = [
  { id: 'wallet', label: 'Billetera' },
  { id: 'card', label: 'Tarjeta' },
  { id: 'cash', label: 'Efectivo' },
  { id: 'business', label: 'Negocio' },
  { id: 'phone-portrait', label: 'Móvil' },
  { id: 'briefcase', label: 'Trabajo' },
  { id: 'home', label: 'Hogar' },
  { id: 'car', label: 'Auto' },
];

export const COLORES_CUENTA: string[] = [
  '#4A90D9',
  '#7B68EE',
  '#50C878',
  '#FF6B6B',
  '#FFD700',
  '#FF8C00',
  '#20B2AA',
  '#FF69B4',
];

