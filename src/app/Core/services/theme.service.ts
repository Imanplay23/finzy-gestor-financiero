import { Injectable, signal, effect } from '@angular/core';

const STORAGE_KEY = 'finzy-dark-mode';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly darkMode = signal<boolean>(false);

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    this.darkMode.set(saved !== null ? saved === 'true' : prefersDark);
    this.applyTheme(this.darkMode());

    effect(() => {
      const dark = this.darkMode();
      this.applyTheme(dark);
      localStorage.setItem(STORAGE_KEY, String(dark));
    });
  }

  toggle(): void {
    this.darkMode.set(!this.darkMode());
  }

  private applyTheme(dark: boolean): void {
    document.documentElement.classList.toggle('ion-palette-dark', dark);
  }
}
