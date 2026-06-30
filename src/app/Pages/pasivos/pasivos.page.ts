import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ModalController, ToastController, AlertController,
  IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton, IonIcon,
  IonItemSliding, IonItem, IonItemOptions, IonItemOption, IonLabel,
  IonFab, IonFabButton, IonCard, IonCardContent,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  arrowBackOutline, addOutline, createOutline, trashOutline,
  cardOutline, checkmarkCircleOutline, alertCircleOutline,
} from 'ionicons/icons';
import { PasivoService } from '../../Core/services/pasivo.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoPasivoModal } from '../../modals/nuevo-pasivo/nuevo-pasivo.modal';
import { Pasivo } from '../../Core/models';

@Component({
  selector: 'app-pasivos',
  templateUrl: 'pasivos.page.html',
  styleUrls: ['pasivos.page.scss'],
  imports: [
    DatePipe, DecimalPipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent, IonButtons, IonButton, IonIcon,
    IonItemSliding, IonItem, IonItemOptions, IonItemOption, IonLabel,
    IonFab, IonFabButton, IonCard, IonCardContent,
  ],
})
export class PasivosPage {
  private router = inject(Router);
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);
  private alertCtrl = inject(AlertController);

  pasivoService = inject(PasivoService);

  constructor() {
    addIcons({
      arrowBackOutline, addOutline, createOutline, trashOutline,
      cardOutline, checkmarkCircleOutline, alertCircleOutline,
    });
  }

  volver(): void {
    this.router.navigate(['/tabs/dashboard']);
  }

  porcentaje(p: Pasivo): number {
    if (p.montoTotal <= 0) return 0;
    return Math.min((p.montoPagado / p.montoTotal) * 100, 100);
  }

  vencido(p: Pasivo): boolean {
    return new Date(p.fechaVencimiento) < new Date(new Date().toDateString());
  }

  async abrirNuevo(): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevoPasivoModal,
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Pasivo registrado', 'success');
  }

  async editar(p: Pasivo): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: NuevoPasivoModal,
      componentProps: { pasivo: p },
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Pasivo actualizado', 'success');
  }

  async abonar(p: Pasivo): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: `Abonar a "${p.descripcion}"`,
      inputs: [{ name: 'monto', type: 'number', placeholder: '0.00', min: 0 }],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Abonar',
          handler: async (data) => {
            const monto = parseFloat(data.monto);
            if (!monto || monto <= 0) return false;
            await this.pasivoService.abonar(p.id, monto);
            await this.toast('Abono registrado', 'success');
            return true;
          },
        },
      ],
    });
    await alert.present();
  }

  async eliminar(p: Pasivo): Promise<void> {
    const alert = await this.alertCtrl.create({
      header: 'Eliminar pasivo',
      message: `¿Eliminar "${p.descripcion}"?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            await this.pasivoService.eliminar(p.id);
            await this.toast('Pasivo eliminado', 'dark');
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
