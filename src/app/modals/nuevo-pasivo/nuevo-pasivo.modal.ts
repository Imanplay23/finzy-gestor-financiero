import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
  IonSelect, IonSelectOption,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, saveOutline } from 'ionicons/icons';
import { PasivoService } from '../../Core/services/pasivo.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AuthService } from '../../Core/services/auth.service';
import { Pasivo, Divisa } from '../../Core/models';
import { VoiceDictationComponent } from '../../shared/voice-dictation/voice-dictation.component';
import { cleanVoiceName, extractVoiceAmount, extractVoiceDate } from '../../shared/voice-dictation/voice-finance.parser';
import { VoiceAiFields } from '../../shared/voice-dictation/voice-ai.service';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-nuevo-pasivo-modal',
  templateUrl: 'nuevo-pasivo.modal.html',
  styleUrls: ['nuevo-pasivo.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
    IonSelect, IonSelectOption, VoiceDictationComponent,
    KeyboardFlowDirective,
  ],
})
export class NuevoPasivoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private pasivoService = inject(PasivoService);
  private cuentaService = inject(CuentaService);
  private authService = inject(AuthService);

  @Input() pasivo: Pasivo | null = null;

  hoy = new Date().toISOString().split('T')[0];
  descripcion = '';
  montoTotal: number | null = null;
  fechaVencimiento = '';
  divisa: Divisa = 'DOP';

  readonly divisas: { valor: Divisa; label: string }[] = [
    { valor: 'DOP', label: 'Peso dominicano (DOP)' },
    { valor: 'USD', label: 'Dólar estadounidense (USD)' },
    { valor: 'EUR', label: 'Euro (EUR)' },
    { valor: 'GBP', label: 'Libra esterlina (GBP)' },
    { valor: 'MXN', label: 'Peso mexicano (MXN)' },
    { valor: 'COP', label: 'Peso colombiano (COP)' },
  ];

  get esEdicion(): boolean {
    return !!this.pasivo;
  }

  constructor() {
    addIcons({ closeOutline, saveOutline });
  }

  ngOnInit(): void {
    if (this.pasivo) {
      this.descripcion = this.pasivo.descripcion;
      this.montoTotal = this.pasivo.montoTotal;
      this.fechaVencimiento = this.pasivo.fechaVencimiento;
      this.divisa = this.pasivo.divisa;
    } else {
      this.divisa = this.cuentaService.cuentaActiva()?.divisa as Divisa
        ?? this.authService.usuario()?.divisa
        ?? 'DOP';
    }
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  aplicarDictado(texto: string): void {
    const nombre = cleanVoiceName(texto);
    const monto = extractVoiceAmount(texto);
    const fecha = extractVoiceDate(texto);
    if (nombre) this.descripcion = nombre;
    if (monto !== null) this.montoTotal = monto;
    if (fecha && fecha >= this.hoy) this.fechaVencimiento = fecha;
    const faltantes = [
      ...(monto === null ? ['No detecté el monto total'] : []),
      ...(!fecha ? ['selecciona la fecha de vencimiento'] : []),
    ];
    if (fecha && fecha < this.hoy) void this.error('La fecha reconocida ya pasó. Elige un vencimiento futuro.');
    else if (faltantes.length) void this.error(`${faltantes.join(' y ')} antes de guardar.`);
  }

  aplicarInterpretacion(fields: VoiceAiFields): void {
    if (fields.description) this.descripcion = fields.description;
    if (fields.amount !== null && fields.amount > 0) this.montoTotal = fields.amount;
    if (fields.dueDate && fields.dueDate >= this.hoy) this.fechaVencimiento = fields.dueDate;
    if (fields.dueDate && fields.dueDate < this.hoy) {
      void this.error('La IA reconoció una fecha pasada. Elige un vencimiento futuro.');
    }
  }

  async guardar(): Promise<void> {
    if (!this.descripcion.trim()) return this.error('Ingresa una descripción');
    if (!this.montoTotal || this.montoTotal <= 0) return this.error('Ingresa un monto total válido');
    if (!this.fechaVencimiento) return this.error('Selecciona una fecha de vencimiento');

    if (this.esEdicion && this.pasivo) {
      await this.pasivoService.editar(this.pasivo.id, {
        descripcion: this.descripcion.trim(),
        montoTotal: this.montoTotal,
        fechaVencimiento: this.fechaVencimiento,
      });
    } else {
      await this.pasivoService.agregar(this.descripcion.trim(), this.montoTotal, this.fechaVencimiento, this.divisa);
    }

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message: msg, duration: 2500, color: 'danger', position: 'top' });
    await toast.present();
  }
}
