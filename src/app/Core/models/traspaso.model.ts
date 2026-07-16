export interface Traspaso {
  id: string;
  cuentaOrigenId: string;
  cuentaDestinoId: string;
  uid: string;
  monto: number;           // monto debitado de origen (en divisaOrigen)
  montoDestino?: number;   // monto acreditado en destino (en divisaDestino); igual a monto si misma divisa
  divisaOrigen?: string;
  divisaDestino?: string;
  nota?: string;
  fecha: string;
  creadoEn: number;
}
