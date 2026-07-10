import { Component, inject, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonItem, IonLabel, IonInput,
  IonSelect, IonSelectOption, IonIcon, IonCard,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { saveOutline, closeOutline } from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { CategoriaService } from '../../Core/services/categoria.service';
import { Transaccion } from '../../Core/models';

@Component({
  selector: 'app-nuevo-gasto-modal',
  templateUrl: 'nuevo-gasto.modal.html',
  styleUrls: ['nuevo-gasto.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonItem, IonLabel, IonInput,
    IonSelect, IonSelectOption, IonIcon, IonCard,
  ],
})
export class NuevoGastoModal implements OnInit {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private transaccionService = inject(TransaccionService);
  categoriaService = inject(CategoriaService);

  @Input() tipo: 'gasto' | 'ingreso' = 'gasto';
  @Input() transaccion: Transaccion | null = null;
  @Input() periodoId!: string;
  @Input() categoriaIdPreset: string | null = null;

  hoy = new Date().toISOString().split('T')[0];

  descripcion = '';
  monto: number | null = null;
  categoriaId = '';
  fechaInput = new Date().toISOString().split('T')[0];
  horaInput = new Date().toTimeString().slice(0, 5);

  get categorias() {
    return this.tipo === 'gasto' ? this.categoriaService.categoriasGasto() : this.categoriaService.categoriasIngreso();
  }

  get esEdicion(): boolean {
    return !!this.transaccion;
  }

  get titulo(): string {
    if (this.esEdicion) return this.tipo === 'gasto' ? 'Editar gasto' : 'Editar ingreso';
    return this.tipo === 'gasto' ? 'Nuevo gasto' : 'Nuevo ingreso';
  }

  get labelBoton(): string {
    if (this.esEdicion) return 'Guardar cambios';
    return this.tipo === 'gasto' ? 'Agregar gasto' : 'Agregar ingreso';
  }

  constructor() {
    addIcons({ saveOutline, closeOutline });
  }

  ngOnInit(): void {
    if (this.transaccion) {
      this.tipo = this.transaccion.tipo;
      this.descripcion = this.transaccion.descripcion;
      this.monto = this.transaccion.monto;
      this.categoriaId = this.transaccion.categoriaId;
      this.fechaInput = this.transaccion.fecha;
      this.horaInput = this.transaccionService.hora12aInput(this.transaccion.hora);
    } else if (this.categoriaIdPreset) {
      this.categoriaId = this.categoriaIdPreset;
      this.descripcion = 'Diferencia de balance';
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

    if (this.esEdicion && this.transaccion) {
      await this.transaccionService.editar({
        ...this.transaccion,
        descripcion: this.descripcion.trim(),
        monto: this.monto!,
        categoriaId: this.categoriaId,
        fecha: this.fechaInput,
        hora,
      });
    } else {
      await this.transaccionService.agregar({
        tipo: this.tipo,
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
      message: msg, duration: 2500, color: 'danger', position: 'top',
    });
    await toast.present();
  }
}
