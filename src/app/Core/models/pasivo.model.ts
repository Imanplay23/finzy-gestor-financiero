import { Divisa } from './usuario.model';

export interface Pasivo {
  id: string;
  cuentaId?: string;
  uid: string;
  descripcion: string;
  /** Divisa fija del pasivo: montoTotal y montoPagado siempre están en esta divisa,
   *  sin importar la cuenta activa o la divisa global del usuario. */
  divisa: Divisa;
  montoTotal: number;
  montoPagado: number;
  fechaVencimiento: string;
  creadoEn: number;
}
