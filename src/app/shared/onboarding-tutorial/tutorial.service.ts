import { Injectable, inject } from '@angular/core';
import { ModalController } from '@ionic/angular/standalone';

const TUTORIAL_KEY = 'finzy.tutorial.inicio.v1';

@Injectable({ providedIn: 'root' })
export class TutorialService {
  private modalController = inject(ModalController);
  private opening = false;

  async showOnFirstRun(): Promise<void> {
    if (this.hasSeenTutorial()) return;
    await this.present();
  }

  async openAgain(): Promise<void> {
    await this.present();
  }

  private async present(): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    try {
      const { TutorialModal } = await import('./tutorial.modal');
      const modal = await this.modalController.create({
        component: TutorialModal,
        cssClass: 'finzy-onboarding-modal',
        backdropDismiss: false,
        showBackdrop: true,
      });
      await modal.present();
      await modal.onDidDismiss();
      try { localStorage.setItem(TUTORIAL_KEY, 'true'); } catch { /* El tutorial puede usarse aunque el navegador bloquee el almacenamiento. */ }
    } finally {
      this.opening = false;
    }
  }

  private hasSeenTutorial(): boolean {
    try {
      return typeof localStorage !== 'undefined' && localStorage.getItem(TUTORIAL_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
