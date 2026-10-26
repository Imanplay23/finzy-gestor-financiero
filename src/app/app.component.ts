import { Component, inject } from '@angular/core';
import { IonApp, IonRouterOutlet, IonSpinner } from '@ionic/angular/standalone';
import { DatabaseService } from './Core/services/database.service';
import { NotificationService } from './Core/services/notification.service';
import { AuthService } from './Core/services/auth.service';
import { TransaccionService } from './Core/services/transaccion.service';
import { ThemeService } from './Core/services/theme.service';
import { initializeApp } from 'firebase/app';
import { getAnalytics } from "firebase/analytics";

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [IonApp, IonRouterOutlet, IonSpinner],
})
export class AppComponent {
  authService = inject(AuthService);

  // Inyectar DatabaseService para que sus efectos arranquen al iniciar la app
  constructor(
    private db: DatabaseService,
    private notificationService: NotificationService,
    private transaccionService: TransaccionService,
    private themeService: ThemeService,
  ) {}
}
