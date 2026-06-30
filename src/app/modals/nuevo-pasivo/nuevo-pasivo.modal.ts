import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, saveOutline } from 'ionicons/icons';
import { PasivoService } from '../../Core/services/pasivo.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { Pasivo } from '../../Core/models';

@Component({
  selector: 'app-nuevo-pasivo-modal',
  templateUrl: 'nuevo-pasivo.modal.html',
  styleUrls: ['nuevo-pasivo.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
  ],
})
export class NuevoPasivoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private pasivoService = inject(PasivoService);
  private cuentaService = inject(CuentaService);

  @Input() pasivo: Pasivo | null = null;

  hoy = new Date().toISOString().split('T')[0];
  descripcion = '';
  montoTotal: number | null = null;
  fechaVencimiento = '';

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
    }
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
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
      const cuentaId = this.cuentaService.cuentaActiva()!.id;
      await this.pasivoService.agregar(cuentaId, this.descripcion.trim(), this.montoTotal, this.fechaVencimiento);
    }

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message: msg, duration: 2500, color: 'danger', position: 'top' });
    await toast.present();
  }
}
