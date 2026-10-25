import { Component } from '@angular/core';
import { IonIcon, IonRouterOutlet } from '@ionic/angular/standalone';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { addIcons } from 'ionicons';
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
  constructor() {
    addIcons({
      homeOutline, home,
      swapHorizontalOutline,
      walletOutline, wallet,
      barChartOutline, barChart,
      settingsOutline,
    });
  }
}
