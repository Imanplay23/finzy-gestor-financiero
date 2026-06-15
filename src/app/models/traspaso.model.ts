export interface Traspaso {
  id: string;
  cuentaOrigenId: string;
  cuentaDestinoId: string;
  uid: string;
  monto: number;
  nota?: string;
  fecha: string;
  creadoEn: number;
}
