import { Component, inject, effect } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { NotificationService } from './services/notification.service';
import { TransaccionService } from './services/transaccion.service';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  private notificationService = inject(NotificationService);
  private transaccionService = inject(TransaccionService);
  private authService = inject(AuthService);

  constructor() {
    // Inicializar notificaciones cuando el usuario esté autenticado
    effect(() => {
      if (this.authService.usuario()) {
        this.notificationService.init();
      }
    });

    // Verificar presupuesto cada vez que cambian los gastos
    effect(() => {
      const total = this.transaccionService.totalGastadoPeriodo();
      if (total > 0) {
        this.notificationService.verificarPresupuesto();
      }
    });
  }
}
