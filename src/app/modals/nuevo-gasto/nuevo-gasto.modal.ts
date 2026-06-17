import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent, IonFooter,
  IonButtons, IonButton, IonItem, IonLabel, IonInput,
  IonSelect, IonSelectOption, IonIcon, IonCard,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { saveOutline, closeOutline } from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CATEGORIAS_GASTO, Transaccion } from '../../Core/models';

@Component({
  selector: 'app-nuevo-gasto-modal',
  templateUrl: 'nuevo-gasto.modal.html',
  styleUrls: ['nuevo-gasto.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonFooter,
    IonButtons, IonButton, IonItem, IonLabel, IonInput,
    IonSelect, IonSelectOption, IonIcon, IonCard,
  ],
})
export class NuevoGastoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private transaccionService = inject(TransaccionService);

  @Input() gasto: Transaccion | null = null;
  @Input() periodoId!: string;

  categorias = CATEGORIAS_GASTO;
  hoy = new Date().toISOString().split('T')[0];

  descripcion = '';
  monto: number | null = null;
  categoriaId = '';
  fechaInput = new Date().toISOString().split('T')[0];
  horaInput = new Date().toTimeString().slice(0, 5);

  get esEdicion(): boolean {
    return !!this.gasto;
  }

  constructor() {
    addIcons({ saveOutline, closeOutline });
  }

  ngOnInit(): void {
    if (this.gasto) {
      this.descripcion = this.gasto.descripcion;
      this.monto = this.gasto.monto;
      this.categoriaId = this.gasto.categoriaId;
      this.fechaInput = this.gasto.fecha;
      this.horaInput = this.transaccionService.hora12aInput(this.gasto.hora);
    }
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  async guardar(): Promise<void> {
    if (!this.descripcion.trim()) return this.error('Ingresa una descripción');
    if (!this.monto || this.monto <= 0) return this.error('Ingresa un monto válido mayor a 0');
    if (!this.categoriaId) return this.error('Selecciona una categoría');

    const hora = this.transaccionService.horaInputA12h(this.horaInput);

    if (this.esEdicion && this.gasto) {
      await this.transaccionService.editar({
        ...this.gasto,
        descripcion: this.descripcion.trim(),
        monto: this.monto!,
        categoriaId: this.categoriaId,
        fecha: this.fechaInput,
        hora,
      });
    } else {
      await this.transaccionService.agregar({
        tipo: 'gasto',
        descripcion: this.descripcion.trim(),
        monto: this.monto!,
        categoriaId: this.categoriaId,
        fecha: this.fechaInput,
        hora,
        periodoId: this.periodoId,
      });
    }

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg,
      duration: 2500,
      color: 'danger',
      position: 'top',
    });
    await toast.present();
  }
}
