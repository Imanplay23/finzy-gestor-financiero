import { Component, inject, Input, computed } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  ModalController, ToastController, AlertController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonButton, IonIcon, IonList, IonItem, IonItemSliding,
  IonItemOptions, IonItemOption, IonLabel, IonInput,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { closeOutline, createOutline, trashOutline, addCircleOutline, saveOutline, checkmarkOutline } from 'ionicons/icons';
import { CategoriaService, CategoriaDoc, MAX_CATEGORIAS, COLORES_CATEGORIA } from '../../Core/services/categoria.service';
import { KeyboardFlowDirective } from '../../shared/keyboard-flow/keyboard-flow.directive';

@Component({
  selector: 'app-categorias-modal',
  templateUrl: 'categorias.modal.html',
  styleUrls: ['categorias.modal.scss'],
  imports: [
    FormsModule,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonButton, IonIcon, IonList, IonItem, IonItemSliding,
    IonItemOptions, IonItemOption, IonLabel, IonInput,
    KeyboardFlowDirective,
  ],
})
export class CategoriasModal {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);
  categoriaService = inject(CategoriaService);

  @Input() tipo: 'gasto' | 'ingreso' = 'gasto';

  readonly max = MAX_CATEGORIAS;
  readonly colores = COLORES_CATEGORIA;

  editandoId: string | null = null;
  nombreEdicion = '';
  colorEdicion = '';

  nuevoNombre = '';
  colorNuevo = COLORES_CATEGORIA[0];
  mostrarFormNuevo = false;

  categorias = computed(() =>
    this.tipo === 'gasto' ? this.categoriaService.categoriasGasto() : this.categoriaService.categoriasIngreso());

  get titulo(): string {
    return this.tipo === 'gasto' ? 'Categorías de gastos' : 'Categorías de ingresos';
  }

  constructor() {
    addIcons({ closeOutline, createOutline, trashOutline, addCircleOutline, saveOutline, checkmarkOutline });
  }

  cerrar(): void {
    this.modalCtrl.dismiss();
  }

  iniciarEdicion(cat: CategoriaDoc): void {
    this.mostrarFormNuevo = false;
    this.editandoId = cat.id;
    this.nombreEdicion = cat.nombre;
    this.colorEdicion = cat.color;
  }

  async guardarEdicion(): Promise<void> {
    if (!this.editandoId || !this.nombreEdicion.trim()) return;
    await this.categoriaService.editar(this.editandoId, {
      nombre: this.nombreEdicion.trim(),
      color: this.colorEdicion,
    });
    this.editandoId = null;
    this.nombreEdicion = '';
    await this.toast('Categoría actualizada', 'success');
  }

  cancelarEdicion(): void {
    this.editandoId = null;
    this.nombreEdicion = '';
  }

  async eliminar(cat: CategoriaDoc): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar categoría',
      message: `¿Eliminar "${cat.nombre}"? Las transacciones existentes con esta categoría no se modificarán.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              await this.categoriaService.eliminar(cat.id);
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

  abrirNuevo(): void {
    this.editandoId = null;
    this.mostrarFormNuevo = true;
    this.colorNuevo = this.colores[Math.floor(Math.random() * this.colores.length)];
  }

  async agregar(): Promise<void> {
    if (!this.nuevoNombre.trim()) return;
    const iconoPorDefecto = this.tipo === 'gasto' ? 'pricetag-outline' : 'cash-outline';
    try {
      await this.categoriaService.agregar(this.tipo, this.nuevoNombre.trim(), iconoPorDefecto, this.colorNuevo);
      this.nuevoNombre = '';
      this.mostrarFormNuevo = false;
      await this.toast('Categoría agregada', 'success');
    } catch (e: any) {
      await this.toast(e.message ?? 'No se pudo agregar', 'danger');
    }
  }

  cancelarNuevo(): void {
    this.mostrarFormNuevo = false;
    this.nuevoNombre = '';
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({ message: msg, duration: 2000, color, position: 'top' });
    await t.present();
  }
}
