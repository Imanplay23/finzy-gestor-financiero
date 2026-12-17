import { AfterViewInit, Directive, ElementRef, HostListener } from '@angular/core';

/** Permite avanzar entre campos y activar la acción principal desde el teclado móvil. */
@Directive({
  selector: '[appKeyboardFlow]',
  standalone: true,
})
export class KeyboardFlowDirective implements AfterViewInit {
  private readonly fieldSelector = 'ion-input, ion-textarea, input:not([type="hidden"]), textarea';

  constructor(private host: ElementRef<HTMLElement>) {}

  ngAfterViewInit(): void {
    const fields = this.camposVisibles();
    fields.forEach((field, index) => {
      field.setAttribute('enterkeyhint', index === fields.length - 1 ? 'done' : 'next');
    });
  }

  @HostListener('keydown.enter', ['$event'])
  onEnter(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.isComposing || event.defaultPrevented) return;

    const fields = this.camposVisibles();
    const current = event.composedPath().find((node): node is HTMLElement =>
      node instanceof HTMLElement && fields.includes(node),
    );
    if (!current) return;

    const currentIndex = fields.indexOf(current);
    if (currentIndex < 0) return;

    event.preventDefault();
    event.stopPropagation();

    const next = fields.slice(currentIndex + 1).find((field) => !field.hasAttribute('disabled'));
    if (next) {
      const focusable = next as HTMLElement & { setFocus?: () => Promise<void> };
      if (focusable.setFocus) void focusable.setFocus();
      else focusable.focus();
      return;
    }

    const submit = this.host.nativeElement.querySelector<HTMLElement>(
      'ion-button.modal-btn:not([disabled]), [data-keyboard-submit]:not([disabled])',
    );
    submit?.click();
  }

  private camposVisibles(): HTMLElement[] {
    return Array.from(this.host.nativeElement.querySelectorAll<HTMLElement>(this.fieldSelector))
      .filter((field) => field.getClientRects().length > 0 && field.getAttribute('aria-hidden') !== 'true');
  }
}
