import { Injectable, signal } from '@angular/core';

const STORAGE_KEY = 'finzy-dark-mode';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly darkMode = signal<boolean>(false);

  constructor() {
    const saved = localStorage.getItem(STORAGE_KEY);
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = saved !== null ? saved === 'true' : prefersDark;
    this.darkMode.set(initial);
    this.applyTheme(initial);
  }

  toggle(): void {
    const next = !this.darkMode();
    this.darkMode.set(next);
    this.applyTheme(next);
    localStorage.setItem(STORAGE_KEY, String(next));
  }

  private applyTheme(dark: boolean): void {
    document.documentElement.classList.toggle('ion-palette-dark', dark);
  }
}
