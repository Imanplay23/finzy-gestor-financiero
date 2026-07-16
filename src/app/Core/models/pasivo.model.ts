export interface Pasivo {
  id: string;
  cuentaId?: string;
  uid: string;
  descripcion: string;
  montoTotal: number;
  montoPagado: number;
  fechaVencimiento: string;
  creadoEn: number;
}
