import { Component, HostListener, inject } from '@angular/core';
import { NgStyle } from '@angular/common';
import { IonButton } from '@ionic/angular/standalone';
import { TutorialService } from './tutorial.service';

@Component({
  selector: 'app-coachmark',
  standalone: true,
  imports: [IonButton, NgStyle],
  templateUrl: './coachmark.component.html',
  styleUrl: './coachmark.component.scss',
})
export class CoachmarkComponent {
  readonly tutorial = inject(TutorialService);

  @HostListener('window:resize')
  onResize(): void { this.tutorial.actualizarPosicion(); }

  @HostListener('window:keydown.escape')
  onEscape(): void { this.tutorial.cerrar(true); }

  panelStyle(rect: { top: number; left: number; width: number; height: number }): Record<string, string> {
    const width = Math.min(344, window.innerWidth - 32);
    const left = Math.max(16, Math.min(window.innerWidth - width - 16, rect.left + rect.width / 2 - width / 2));
    const altoPanel = 225;
    const abajo = rect.top + rect.height + 18;
    const top = abajo + altoPanel <= window.innerHeight - 12
      ? abajo
      : Math.max(12, rect.top - altoPanel - 18);
    return { width: `${width}px`, left: `${left}px`, top: `${top}px` };
  }

  siguiente(): void { void this.tutorial.avanzar(); }
  omitir(): void { this.tutorial.cerrar(true); }
}
