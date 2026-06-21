import { Component, inject, effect } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { NotificationService } from './Core/services/notification.service';
import { TransaccionService } from './Core/services/transaccion.service';
import { AuthService } from './Core/services/auth.service';
import { CuentaService } from './Core/services/cuenta.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private notificationService = inject(NotificationService);
  private transaccionService = inject(TransaccionService);
  private authService = inject(AuthService);
  private cuentaService = inject(CuentaService);

  constructor() {
    effect(() => {
      if (this.authService.usuario()) {
        this.cuentaService.iniciar();
        this.notificationService.init();
      }
    });

    effect(() => {
      const total = this.transaccionService.totalGastadoPeriodo();
      if (total > 0) {
        this.notificationService.verificarPresupuesto();
      }
    });
  }
}
