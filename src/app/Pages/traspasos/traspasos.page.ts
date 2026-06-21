import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  ModalController, ToastController,
  IonHeader, IonToolbar, IonTitle, IonContent,
  IonButtons, IonBackButton, IonIcon, IonLabel, IonNote,
  IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
  IonFab, IonFabButton,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { trashOutline, addOutline, swapHorizontalOutline, arrowForwardOutline } from 'ionicons/icons';
import { TraspasoService } from '../../Core/services/traspaso.service';
import { CuentaService } from '../../Core/services/cuenta.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';
import { NuevoTraspasoModal } from '../../modals/nuevo-traspaso/nuevo-traspaso.modal';

@Component({
  selector: 'app-traspasos',
  templateUrl: 'traspasos.page.html',
  styleUrls: ['traspasos.page.scss'],
  imports: [
    DatePipe, AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent,
    IonButtons, IonBackButton, IonIcon, IonLabel, IonNote,
    IonList, IonItem, IonItemSliding, IonItemOptions, IonItemOption,
    IonFab, IonFabButton,
  ],
})
export class TraspasosPage implements OnInit, OnDestroy {
  private modalCtrl = inject(ModalController);
  private toastCtrl = inject(ToastController);

  traspasoService = inject(TraspasoService);
  cuentaService = inject(CuentaService);

  constructor() {
    addIcons({ trashOutline, addOutline, swapHorizontalOutline, arrowForwardOutline });
  }

  ngOnInit(): void {
    const cuenta = this.cuentaService.cuentaActiva();
    if (cuenta) this.traspasoService.iniciar(cuenta.id);
  }

  ngOnDestroy(): void {
    this.traspasoService.detener();
  }

  getNombreCuenta(id: string): string {
    return this.cuentaService.cuentas().find((c) => c.id === id)?.nombre ?? id;
  }

  async abrirNuevo(): Promise<void> {
    if (this.cuentaService.cuentas().length < 2) {
      await this.toast('Necesitas al menos 2 cuentas para hacer un traspaso.', 'warning');
      return;
    }
    const modal = await this.modalCtrl.create({
      component: NuevoTraspasoModal,
      breakpoints: [0, 0.85, 1],
      initialBreakpoint: 0.85,
    });
    await modal.present();
    const { data } = await modal.onWillDismiss();
    if (data?.guardado) await this.toast('Traspaso registrado', 'success');
  }

  async eliminar(id: string): Promise<void> {
    await this.traspasoService.eliminar(id);
    await this.toast('Traspaso eliminado', 'dark');
  }

  private async toast(msg: string, color: string): Promise<void> {
    const t = await this.toastCtrl.create({ message: msg, duration: 2000, color, position: 'top' });
    await t.present();
  }
}
