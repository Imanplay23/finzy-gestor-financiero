import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular/standalone';
import { DatabaseService } from './Core/services/database.service';
import { NotificationService } from './Core/services/notification.service';
import { AuthService } from './Core/services/auth.service';
import { TransaccionService } from './Core/services/transaccion.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  imports: [IonApp, IonRouterOutlet],
})
export class AppComponent {
  // Inyectar DatabaseService para que sus efectos arranquen al iniciar la app
  constructor(
    private db: DatabaseService,
    private notificationService: NotificationService,
    private authService: AuthService,
    private transaccionService: TransaccionService,
  ) {}
}
