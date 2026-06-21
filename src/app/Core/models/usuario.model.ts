export interface Usuario {
  uid: string;
  email: string;
  divisa: Divisa;
  tipoPeriodo: TipoPeriodo;
  tema: 'claro' | 'oscuro';
  creadoEn: number;
}

export type Divisa = 'DOP' | 'USD' | 'EUR' | 'GBP' | 'MXN' | 'COP';
export type TipoPeriodo = 'mensual' | 'quincenal' | 'semanal';
