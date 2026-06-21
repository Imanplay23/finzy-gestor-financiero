import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  removeCircleOutline, addCircleOutline, swapHorizontalOutline,
} from 'ionicons/icons';
import { TransaccionService } from '../../Core/services/transaccion.service';
import { AppCurrencyPipe } from '../../Core/pipes/currency.pipe';

@Component({
  selector: 'app-movimientos',
  templateUrl: 'movimientos.page.html',
  styleUrls: ['movimientos.page.scss'],
  imports: [
    AppCurrencyPipe,
    IonHeader, IonToolbar, IonTitle, IonContent, IonIcon,
  ],
})
export class MovimientosPage {
  private router = inject(Router);
  transaccionService = inject(TransaccionService);

  constructor() {
    addIcons({ removeCircleOutline, addCircleOutline, swapHorizontalOutline });
  }

  irA(ruta: string): void {
    this.router.navigate(['/tabs', ruta]);
  }
}
