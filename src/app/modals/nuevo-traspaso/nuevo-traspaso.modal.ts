import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent, IonFooter,
  IonButtons, IonButton, IonItem, IonLabel, IonInput,
  IonSelect, IonSelectOption, IonIcon, IonCard, IonCardContent, IonNote,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, swapHorizontalOutline, arrowForwardOutline } from 'ionicons/icons';
import { TraspasoService } from '../../Core/services/traspaso.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { Cuenta } from '../../Core/models';

@Component({
  selector: 'app-nuevo-traspaso-modal',
  templateUrl: 'nuevo-traspaso.modal.html',
  styleUrls: ['nuevo-traspaso.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent, IonFooter,
    IonButtons, IonButton, IonItem, IonLabel, IonInput,
    IonSelect, IonSelectOption, IonIcon, IonCard, IonCardContent, IonNote,
  ],
})
export class NuevoTraspasoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private traspasoService = inject(TraspasoService);
  cuentaService = inject(CuentaService);

  cuentaOrigenId = '';
  cuentaDestinoId = '';
  monto: number | null = null;
  nota = '';
  fechaInput = new Date().toISOString().split('T')[0];
  hoy = new Date().toISOString().split('T')[0];

  get cuentasDestino(): Cuenta[] {
    return this.cuentaService.cuentas().filter((c) => c.id !== this.cuentaOrigenId);
  }

  get cuentaOrigen(): Cuenta | undefined {
    return this.cuentaService.cuentas().find((c) => c.id === this.cuentaOrigenId);
  }

  get cuentaDestino(): Cuenta | undefined {
    return this.cuentaService.cuentas().find((c) => c.id === this.cuentaDestinoId);
  }

  constructor() {
    addIcons({ closeOutline, swapHorizontalOutline, arrowForwardOutline });
  }

  ngOnInit(): void {
    const activa = this.cuentaService.cuentaActiva();
    if (activa) this.cuentaOrigenId = activa.id;
  }

  cancelar(): void {
    this.modalCtrl.dismiss();
  }

  async guardar(): Promise<void> {
    if (!this.cuentaOrigenId) return this.error('Selecciona la cuenta de origen');
    if (!this.cuentaDestinoId) return this.error('Selecciona la cuenta de destino');
    if (this.cuentaOrigenId === this.cuentaDestinoId) return this.error('Las cuentas deben ser diferentes');
    if (!this.monto || this.monto <= 0) return this.error('Ingresa un monto válido mayor a 0');

    await this.traspasoService.agregar(
      this.cuentaOrigenId,
      this.cuentaDestinoId,
      this.monto!,
      this.fechaInput,
      this.nota.trim() || undefined,
    );

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
