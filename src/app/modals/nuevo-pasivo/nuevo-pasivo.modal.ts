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

@Component({
  selector: 'app-nuevo-pasivo-modal',
  templateUrl: 'nuevo-pasivo.modal.html',
  styleUrls: ['nuevo-pasivo.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
    IonSelect, IonSelectOption,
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
