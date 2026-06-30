import { Component, inject, Input, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController, AlertController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonList, IonItem, IonItemSliding,
  IonItemOptions, IonItemOption, IonLabel, IonInput,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, createOutline, trashOutline, addCircleOutline, saveOutline } from 'ionicons/icons';
import { CategoriaService, MAX_CATEGORIAS } from '../../Core/services/categoria.service';

@Component({
  selector: 'app-categorias-modal',
  templateUrl: 'categorias.modal.html',
  styleUrls: ['categorias.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonIcon, IonList, IonItem, IonItemSliding,
    IonItemOptions, IonItemOption, IonLabel, IonInput,
  ],
})
export class CategoriasModal {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);
  categoriaService = inject(CategoriaService);

  @Input() tipo: 'gasto' | 'ingreso' = 'gasto';

  readonly max = MAX_CATEGORIAS;

  editandoId: string | null = null;
  nombreEdicion = '';
  nuevoNombre = '';
  mostrarFormNuevo = false;

  categorias = computed(() =>
    this.tipo === 'gasto' ? this.categoriaService.categoriasGasto() : this.categoriaService.categoriasIngreso());

  get titulo(): string {
    return this.tipo === 'gasto' ? 'Categorías de gastos' : 'Categorías de ingresos';
  }

  constructor() {
    addIcons({ closeOutline, createOutline, trashOutline, addCircleOutline, saveOutline });
  }

  cerrar(): void {
    this.modalCtrl.dismiss();
  }

  iniciarEdicion(id: string, nombreActual: string): void {
    this.editandoId = id;
    this.nombreEdicion = nombreActual;
  }

  async guardarEdicion(): Promise<void> {
    if (!this.editandoId || !this.nombreEdicion.trim()) return;
    await this.categoriaService.editar(this.editandoId, { nombre: this.nombreEdicion.trim() });
    this.editandoId = null;
    this.nombreEdicion = '';
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.nombreEdicion = '';
  }

  async eliminar(id: string, nombre: string): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar categoría',
      message: `¿Eliminar "${nombre}"? Las transacciones existentes con esta categoría no se modificarán.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              await this.categoriaService.eliminar(id);
              await this.toast('Categoría eliminada', 'dark');
            } catch (e: any) {
              await this.toast(e.message ?? 'No se pudo eliminar', 'danger');
            }
          },
        },
      ],
    });
    await alert.present();
  }

  async agregar(): Promise<void> {
    if (!this.nuevoNombre.trim()) return;
    const colorPorDefecto = this.tipo === 'gasto' ? '#9966FF' : '#2dd36f';
    const iconoPorDefecto = this.tipo === 'gasto' ? 'pricetag-outline' : 'cash-outline';
    try {
      await this.categoriaService.agregar(this.tipo, this.nuevoNombre.trim(), iconoPorDefecto, colorPorDefecto);
      this.nuevoNombre = '';
      this.mostrarFormNuevo = false;
      await this.toast('Categoría agregada', 'success');
    } catch (e: any) {
      await this.toast(e.message ?? 'No se pudo agregar', 'danger');
    }
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({ message: msg, duration: 2000, color, position: 'top' });
    await t.present();
  }
}
