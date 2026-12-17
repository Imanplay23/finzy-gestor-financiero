import { Component, inject, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput,
  IonSelect, IonSelectOption, IonIcon, IonCard, IonCardContent,
  IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, saveOutline, calendarOutline, cashOutline, timeOutline } from 'ionicons/icons';
import { PeriodoService } from '../../Core/services/periodo.service';
import { TipoPeriodo } from '../../Core/models';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-nuevo-periodo-modal',
  templateUrl: 'nuevo-periodo.modal.html',
  styleUrls: ['nuevo-periodo.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput,
    IonSelect, IonSelectOption, IonIcon, IonCard, IonCardContent,
    IonNote,
    KeyboardFlowDirective,
  ],
})
export class NuevoPeriodoModal {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private periodoService = inject(PeriodoService);

  @Input() cuentaId!: string;

  presupuesto: number | null = null;
  tipo: TipoPeriodo = 'mensual';
  fechaInicio = new Date().toISOString().split('T')[0];
  hoy = new Date().toISOString().split('T')[0];

  readonly tipos: { value: TipoPeriodo; label: string; desc: string }[] = [
    { value: 'mensual',   label: 'Mensual',    desc: '~30 días' },
    { value: 'quincenal', label: 'Quincenal',  desc: '15 días' },
    { value: 'semanal',   label: 'Semanal',    desc: '7 días' },
  ];

  constructor() {
    addIcons({ closeOutline, saveOutline, calendarOutline, cashOutline, timeOutline });
  }

  get fechaFinEstimada(): string {
    const fecha = new Date(this.fechaInicio + 'T00:00:00');
    if (this.tipo === 'mensual') fecha.setMonth(fecha.getMonth() + 1);
    else if (this.tipo === 'quincenal') fecha.setDate(fecha.getDate() + 14);
    else fecha.setDate(fecha.getDate() + 6);
    fecha.setDate(fecha.getDate() - 1);
    return fecha.toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' });
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  async guardar(): Promise<void> {
    if (!this.presupuesto || this.presupuesto <= 0) {
      return this.error('Ingresa un presupuesto mayor a 0');
    }
    await this.periodoService.crear(this.cuentaId, this.presupuesto, this.tipo);
    this.modalCtrl.dismiss({ creado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
