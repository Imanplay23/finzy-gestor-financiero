import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput,
  IonSelect, IonSelectOption, IonIcon, IonCard,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { saveOutline, closeOutline } from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { Transaccion } from '../../Core/models';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';
import { VoiceDictationComponent } from '../../shared/voice-dictation/voice-dictation.component';
import { VoiceAiCategory, VoiceAiFields } from '../../shared/voice-dictation/voice-ai.service';

@Component({
  selector: 'app-nuevo-gasto-modal',
  templateUrl: 'nuevo-gasto.modal.html',
  styleUrls: ['nuevo-gasto.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput,
    IonSelect, IonSelectOption, IonIcon, IonCard,
    KeyboardFlowDirective,
    VoiceDictationComponent,
  ],
})
export class NuevoGastoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private transaccionService = inject(TransaccionService);
  categoriaService = inject(CategoriaService);

  @Input() tipo: 'gasto' | 'ingreso' = 'gasto';
  @Input() transaccion: Transaccion | null = null;
  @Input() plantilla: Partial<Transaccion> | null = null;
  @Input() periodoId!: string;
  @Input() categoriaIdPreset: string | null = null;

  hoy = new Date().toISOString().split('T')[0];

  descripcion = '';
  monto: number | null = null;
  categoriaId = '';
  fechaInput = new Date().toISOString().split('T')[0];
  horaInput = new Date().toTimeString().slice(0, 5);
  guardando = false;

  get categorias() {
    return this.tipo === 'gasto' ? this.categoriaService.categoriasGasto() : this.categoriaService.categoriasIngreso();
  }

  get categoriasParaVoz(): VoiceAiCategory[] {
    return this.categorias.map((categoria) => ({ id: categoria.id, name: categoria.nombre }));
  }

  get esEdicion(): boolean {
    return !!this.transaccion;
  }

  get titulo(): string {
    if (this.esEdicion) return this.tipo === 'gasto' ? 'Editar gasto' : 'Editar ingreso';
    return this.tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso';
  }

  get labelBoton(): string {
    if (this.esEdicion) return 'Guardar cambios';
    return this.tipo === 'gasto' ? 'Agregar gasto' : 'Agregar ingreso';
  }

  get etiquetaDictado(): string { return this.tipo === 'gasto' ? 'Dictar gasto' : 'Dictar ingreso'; }

  constructor() {
    addIcons({ saveOutline, closeOutline });
  }

  ngOnInit(): void {
    if (this.transaccion) {
      this.tipo = this.transaccion.tipo;
      this.descripcion = this.transaccion.descripcion;
      this.monto = this.transaccion.monto;
      this.categoriaId = this.transaccion.categoriaId;
      this.fechaInput = this.transaccion.fecha;
      this.horaInput = this.transaccionService.hora12aInput(this.transaccion.hora);
    } else if (this.plantilla) {
      this.descripcion = this.plantilla.descripcion ?? '';
      this.monto = this.plantilla.monto ?? null;
      this.categoriaId = this.plantilla.categoriaId ?? '';
    } else if (this.categoriaIdPreset) {
      this.categoriaId = this.categoriaIdPreset;
      this.descripcion = 'Diferencia de balance';
    }
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  aplicarInterpretacion(fields: VoiceAiFields): void {
    if (fields.description) this.descripcion = fields.description.slice(0, 60);
    if (fields.amount !== null && fields.amount > 0) this.monto = fields.amount;
    if (fields.categoryId && this.categorias.some((categoria) => categoria.id === fields.categoryId)) {
      this.categoriaId = fields.categoryId;
    }
  }

  aplicarDictadoLocal(transcripcion: string): void {
    const normalizada = this.normalizar(transcripcion);
    const importe = this.extraerMonto(normalizada);
    if (importe !== null) this.monto = importe;
    const palabrasNumero = 'cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiuno|veintidos|veintitres|veinticuatro|veinticinco|veintiseis|veintisiete|veintiocho|veintinueve|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|mil';
    const fraseMontoEnPalabras = new RegExp('\\b(?:' + palabrasNumero + ')(?:\\s+(?:y\\s+)?(?:' + palabrasNumero + '))*\\b', 'g');
    const descripcionLimpia = normalizada
      .replace(/^(?:por favor[, ]*)?(?:gaste|compre|pague|registre|recibi|ingrese|cobre|anota|registra)\s+/, '')
      .replace(/(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/, ' ')
      .replace(fraseMontoEnPalabras, ' ')
      .replace(/\b(?:pesos?|dolares?|euros?|dops?|usd|eur)\b/g, ' ')
      .replace(/^(?:en|de|por)\s+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    this.descripcion = (descripcionLimpia || transcripcion).slice(0, 60);

    const coincidencia = this.buscarCategoria(normalizada);
    if (coincidencia) this.categoriaId = coincidencia.id;
    else {
      const otros = this.categorias.find((c) => this.normalizar(c.nombre) === 'otros');
      if (otros) this.categoriaId = otros.id;
    }

  }

  private buscarCategoria(texto: string): { id: string } | null {
    const exacta = this.categorias.find((c) => {
      const nombre = this.normalizar(c.nombre);
      return nombre.length > 2 && texto.includes(nombre);
    });
    if (exacta) return exacta;

    const alias: Record<string, string[]> = {
      alimentacion: ['comida', 'almuerzo', 'desayuno', 'cena', 'supermercado', 'mercado', 'pan', 'restaurante', 'cafe'],
      transporte: ['gasolina', 'combustible', 'taxi', 'uber', 'bus', 'autobus', 'pasaje', 'parqueo'],
      vivienda: ['alquiler', 'renta', 'electricidad', 'luz', 'agua', 'internet', 'mantenimiento'],
      ocio: ['cine', 'juego', 'concierto', 'salida', 'entretenimiento'],
      salud: ['farmacia', 'medicina', 'medico', 'doctor', 'consulta', 'hospital'],
      educacion: ['colegio', 'escuela', 'universidad', 'libro', 'curso', 'matricula'],
      nomina: ['sueldo', 'salario', 'nomina', 'pago de trabajo'],
      honorarios: ['honorarios', 'cliente', 'servicio profesional', 'consultoria', 'freelance'],
      negocio: ['venta', 'negocio', 'pedido', 'producto'],
      transferencia: ['transferencia', 'transferi', 'deposito'],
    };
    for (const [nombre, palabras] of Object.entries(alias)) {
      if (!palabras.some((palabra) => texto.includes(palabra))) continue;
      const categoria = this.categorias.find((c) => this.normalizar(c.nombre).includes(nombre));
      if (categoria) return categoria;
    }
    return null;
  }

  private extraerMonto(texto: string): number | null {
    const cifra = texto.match(/(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/);
    if (cifra) {
      let valor = cifra[0];
      if (/[.,]\d{3}(?:[.,]|$)/.test(valor) && !/[.,]\d{1,2}$/.test(valor)) {
        valor = valor.replace(/[.,]/g, '');
      } else if (valor.includes(',') && valor.includes('.')) {
        valor = valor.lastIndexOf(',') > valor.lastIndexOf('.')
          ? valor.replace(/\./g, '').replace(',', '.')
          : valor.replace(/,/g, '');
      } else if (valor.includes(',')) {
        valor = valor.replace(',', '.');
      }
      const monto = Number(valor);
      if (Number.isFinite(monto) && monto > 0) return monto;
    }

    const mapa: Record<string, number> = {
      cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
      siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
      quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
      veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
      veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
      treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90,
      cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400,
      quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900,
    };
    const tokens = texto.split(/\s+/);
    let total = 0;
    let actual = 0;
    let encontro = false;
    for (const token of tokens) {
      if (token === 'y' && encontro) continue;
      if (token === 'mil') {
        total += (actual || 1) * 1000;
        actual = 0;
        encontro = true;
      } else if (mapa[token] !== undefined) {
        actual += mapa[token];
        encontro = true;
      } else if (encontro) {
        break;
      }
    }
    const monto = total + actual;
    return encontro && monto > 0 ? monto : null;
  }

  private normalizar(texto: string): string {
    return texto.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  async guardar(): Promise<void> {
    if (this.guardando) return;
    if (!this.descripcion.trim()) return this.error('Ingresa una descripción');
    if (!this.monto || this.monto <= 0) return this.error('Ingresa un monto válido mayor a 0');
    if (!this.categoriaId) return this.error('Selecciona una categoría');

    const hora = this.transaccionService.horaInputA12h(this.horaInput);

    this.guardando = true;
    try {
      if (this.esEdicion && this.transaccion) {
        await this.transaccionService.editar({
          ...this.transaccion,
          descripcion: this.descripcion.trim(),
          monto: this.monto!,
          categoriaId: this.categoriaId,
          fecha: this.fechaInput,
          hora,
        });
      } else {
        await this.transaccionService.agregar({
          tipo: this.tipo,
          descripcion: this.descripcion.trim(),
          monto: this.monto!,
          categoriaId: this.categoriaId,
          fecha: this.fechaInput,
          hora,
          periodoId: this.periodoId,
        });
      }
      await this.modalCtrl.dismiss({ guardado: true });
    } catch {
      await this.error('No se pudo guardar el movimiento. Revisa tu conexión e inténtalo de nuevo.');
    } finally {
      this.guardando = false;
    }
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
