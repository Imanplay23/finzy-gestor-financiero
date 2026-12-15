import { Component } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
} from '@ionic/angular/standalone';

@Component({
  standalone: true,
  selector: 'app-privacidad',
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start">
          <ion-back-button defaultHref="/tabs/configuracion" text=""></ion-back-button>
        </ion-buttons>
        <ion-title>Política de privacidad</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content class="privacy-frame">
      <iframe
        src="assets/politica-de-privacidad.html"
        title="Política de privacidad de Finzy"
        loading="eager"
        referrerpolicy="no-referrer"
      ></iframe>
    </ion-content>
  `,
  styles: [`
    .privacy-frame { --background: #f7f7f5; }
    iframe {
      display: block;
      width: 100%;
      height: 100%;
      min-height: calc(100vh - 56px);
      border: 0;
      background: #f7f7f5;
    }
  `],
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent],
})
export class PrivacidadPage {}
