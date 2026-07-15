import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ModalController, ToastController, IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonSelectOption, IonSelect } from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, saveOutline, checkmarkOutline } from 'ionicons/icons';
import { CuentaService } from '../../Core/services/cuenta.service';
import { Cuenta, IconoCuenta, ICONOS_CUENTA, COLORES_CUENTA, Divisa } from '../../Core/models';

@Component({
  selector: 'app-nueva-cuenta-modal',
  templateUrl: 'nueva-cuenta.modal.html',
  styleUrls: ['nueva-cuenta.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonSelect,
    IonSelectOption
],
})
export class NuevaCuentaModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private cuentaService = inject(CuentaService);

  @Input() cuenta: Cuenta | null = null;
  @Input() canDismiss = true;

  nombre = '';
  iconoSeleccionado: IconoCuenta = 'wallet';
  colorSeleccionado = COLORES_CUENTA[0];
  divisaSeleccionada: Divisa = 'DOP';

  readonly iconos = ICONOS_CUENTA;
  readonly colores = COLORES_CUENTA;

  get esEdicion(): boolean { return !!this.cuenta; }

  constructor() {
    addIcons({ closeOutline, saveOutline, checkmarkOutline });
  }

  ngOnInit(): void {
    if (this.cuenta) {
      this.nombre = this.cuenta.nombre;
      this.iconoSeleccionado = this.cuenta.icono;
      this.colorSeleccionado = this.cuenta.color;
      this.divisaSeleccionada = this.cuenta.divisa || 'DOP';
    }
  }

  cancelar(): void {
    if (this.canDismiss) this.modalCtrl.dismiss();
  }

  async guardar(): Promise<void> {
    console.log('¡El botón se presionó!');
    if (!this.nombre.trim()) return this.error('Ingresa un nombre para la cuenta');

    if (this.esEdicion && this.cuenta) {
      await this.cuentaService.actualizar(this.cuenta.id, {
        nombre: this.nombre.trim(),
        divisa: this.divisaSeleccionada,
        icono: this.iconoSeleccionado,
        color: this.colorSeleccionado,
        
      });
    } else {
      await this.cuentaService.crear({
        nombre: this.nombre.trim(),
        divisa: this.divisaSeleccionada,
        icono: this.iconoSeleccionado,
        color: this.colorSeleccionado,
        saldo: 0,
      });
    }

    this.modalCtrl.dismiss({ guardado: true });
  }

  private async error(msg: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
