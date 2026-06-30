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

@Component({
  selector: 'app-nueva-meta-modal',
  templateUrl: 'nueva-meta.modal.html',
  styleUrls: ['nueva-meta.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput, IonIcon, IonCard,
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
