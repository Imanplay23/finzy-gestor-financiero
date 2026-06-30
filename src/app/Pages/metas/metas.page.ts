import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ModalController, ToastController, AlertController,
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton, IonIcon,
  IonItemSliding, IonItem, IonItemOptions, IonItemOption, IonLabel,
  IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, addOutline, createOutline, trashOutline,
  cashOutline, trophyOutline, flagOutline,
} from 'ionicons/icons';
import { MetaService } from '../../Core/services/meta.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevaMetaModal } from '../../modals/nueva-meta/nueva-meta.modal';
import { MetaAhorro } from '../../Core/models';

@Component({
  selector: 'app-metas',
  templateUrl: 'metas.page.html',
  styleUrls: ['metas.page.scss'],
  imports: [
    DatePipe, DecimalPipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton, IonIcon,
    IonItemSliding, IonItem, IonItemOptions, IonItemOption, IonLabel,
    IonFab, IonFabButton,
  ],
})
export class MetasPage {
  private router = inject(Router);
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);

  metaService = inject(MetaService);

  constructor() {
    addIcons({
      arrowBackOutline, addOutline, createOutline, trashOutline,
      cashOutline, trophyOutline, flagOutline,
    });
  }

  volver(): void {
    this.router.navigate(['/tabs/dashboard']);
  }

  porcentaje(m: MetaAhorro): number {
    if (m.montoObjetivo <= 0) return 0;
    return Math.min((m.montoActual / m.montoObjetivo) * 100, 100);
  }

  async abrirNueva(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaMetaModal,
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Meta creada', 'success');
  }

  async editar(m: MetaAhorro): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevaMetaModal,
      componentProps: { meta: m },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Meta actualizada', 'success');
  }

  async aportar(m: MetaAhorro): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: `Aportar a "${m.nombre}"`,
      inputs: [{ name: 'monto', type: 'number', placeholder: '0.00', min: 0 }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Aportar',
          handler: async (data) => {
            const monto = parseFloat(data.monto);
            if (!monto || monto <= 0) return false;
            await this.metaService.aportar(m.id, monto);
            await this.toast('Aporte registrado', 'success');
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  async eliminar(m: MetaAhorro): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar meta',
      message: `¿Eliminar "${m.nombre}"?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.metaService.eliminar(m.id);
            await this.toast('Meta eliminada', 'dark');
          },
        },
      ],
    });
    await alert.present();
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({ message: msg, duration: 2000, color, position: 'top' });
    await t.present();
  }
}
