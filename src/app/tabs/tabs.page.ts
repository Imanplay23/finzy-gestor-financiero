import { Component, effect, inject } from '@angular/core';
import { IonIcon, IonRouterOutlet } from '@ionic/angular/standalone';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { addIcons } from 'ionicons';
import { TutorialService } from '../shared/onboarding-tutorial/tutorial.service';
import { AuthService } from '../Core/services/auth.service';
import {
  homeOutline, home,
  swapHorizontalOutline,
  walletOutline, wallet,
  barChartOutline, barChart,
  settingsOutline,
} from 'ionicons/icons';

@Component({
  selector: 'app-tabs',
  templateUrl: 'tabs.page.html',
  styleUrl: 'tabs.page.scss',
  imports: [
    IonIcon, IonRouterOutlet, RouterLink, RouterLinkActive,
  ],
})
export class TabsPage {
  private tutorialService = inject(TutorialService);
  private authService = inject(AuthService);

  constructor() {
    addIcons({
      homeOutline, home,
      swapHorizontalOutline,
      walletOutline, wallet,
      barChartOutline, barChart,
      settingsOutline,
    });

    effect(() => {
      if (!this.authService.cargando() && this.authService.uid) {
        window.setTimeout(() => void this.tutorialService.showOnFirstRun(), 350);
      }
    });
  }
}
