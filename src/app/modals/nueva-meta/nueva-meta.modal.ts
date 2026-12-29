import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, saveOutline } from 'ionicons/icons';
import { MetaService } from '../../Core/services/meta.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { MetaAhorro } from '../../Core/models';
import { VoiceDictationComponent } from '../../shared/voice-dictation/voice-dictation.component';
import { cleanVoiceName, extractVoiceAmount, extractVoiceDate } from '../../shared/voice-dictation/voice-finance.parser';
import { VoiceAiFields } from '../../shared/voice-dictation/voice-ai.service';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-nueva-meta-modal',
  templateUrl: 'nueva-meta.modal.html',
  styleUrls: ['nueva-meta.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard, VoiceDictationComponent,
    KeyboardFlowDirective,
  ],
})
export class NuevaMetaModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private metaService = inject(MetaService);
  private cuentaService = inject(CuentaService);

  @Input() meta: MetaAhorro | null = null;

  hoy = new Date().toISOString().split('T')[0];
  nombre = '';
  montoObjetivo: number | null = null;
  fechaLimite = '';

  get esEdicion(): boolean {
    return !!this.meta;
  }

  constructor() {
    addIcons({ closeOutline, saveOutline });
  }

  ngOnInit(): void {
    if (this.meta) {
      this.nombre = this.meta.nombre;
      this.montoObjetivo = this.meta.montoObjetivo;
      this.fechaLimite = this.meta.fechaLimite;
    }
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  aplicarDictado(texto: string): void {
    const nombre = cleanVoiceName(texto);
    const monto = extractVoiceAmount(texto);
    const fecha = extractVoiceDate(texto);
    if (nombre) this.nombre = nombre;
    if (monto !== null) this.montoObjetivo = monto;
    if (fecha && fecha >= this.hoy) this.fechaLimite = fecha;
    const faltantes = [
      ...(monto === null ? ['No detecté el monto objetivo'] : []),
      ...(!fecha ? ['selecciona la fecha límite'] : []),
    ];
    if (fecha && fecha < this.hoy) void this.error('La fecha reconocida ya pasó. Elige una fecha futura para la meta.');
    else if (faltantes.length) void this.error(`${faltantes.join(' y ')} antes de guardar.`);
  }

  aplicarInterpretacion(fields: VoiceAiFields): void {
    if (fields.description) this.nombre = fields.description;
    if (fields.amount !== null && fields.amount > 0) this.montoObjetivo = fields.amount;
    if (fields.dueDate && fields.dueDate >= this.hoy) this.fechaLimite = fields.dueDate;
    if (fields.dueDate && fields.dueDate < this.hoy) {
      void this.error('La IA reconoció una fecha pasada. Elige una fecha futura para la meta.');
    }
  }

  async guardar(): Promise<void> {
    if (!this.nombre.trim()) return this.error('Ingresa un nombre para la meta');
    if (!this.montoObjetivo || this.montoObjetivo <= 0) return this.error('Ingresa un monto objetivo válido');
    if (!this.fechaLimite) return this.error('Selecciona una fecha límite');

    if (this.esEdicion && this.meta) {
      await this.metaService.editar(this.meta.id, {
        nombre: this.nombre.trim(),
        montoObjetivo: this.montoObjetivo,
        fechaLimite: this.fechaLimite,
      });
    } else {
      const cuentaId = this.cuentaService.cuentaActiva()!.id;
      await this.metaService.agregar(cuentaId, this.nombre.trim(), this.montoObjetivo, this.fechaLimite);
    }

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message: msg, duration: 2500, color: 'danger', position: 'top' });
    await toast.present();
  }
}
