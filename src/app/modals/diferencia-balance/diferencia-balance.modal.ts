import { Component, inject, Input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard, IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { saveOutline, closeOutline, scaleOutline } from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-diferencia-balance-modal',
  templateUrl: 'diferencia-balance.modal.html',
  styleUrls: ['diferencia-balance.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard, IonNote,
    KeyboardFlowDirective,
  ],
})
export class DiferenciabalanceModal {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private transaccionService = inject(TransaccionService);
  private categoriaService = inject(CategoriaService);

  @Input() periodoId!: string;

  hoy = new Date().toISOString().split('T')[0];
  descripcion = '';
  monto: number | null = null;
  fechaInput = new Date().toISOString().split('T')[0];
  horaInput = new Date().toTimeString().slice(0, 5);

  constructor() {
    addIcons({ saveOutline, closeOutline, scaleOutline });
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  async guardar(): Promise<void> {
    if (!this.monto || this.monto <= 0) return this.error('Ingresa un monto válido mayor a 0');

    const catId = this.categoriaService.categoriaDiferenciabalance()?.id ?? 'diferencia_balance';
    const hora = this.transaccionService.horaInputA12h(this.horaInput);

    await this.transaccionService.agregar({
      tipo: 'gasto',
      descripcion: this.descripcion.trim() || 'Diferencia de balance',
      monto: this.monto,
      categoriaId: catId,
      fecha: this.fechaInput,
      hora,
      periodoId: this.periodoId,
    });

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
