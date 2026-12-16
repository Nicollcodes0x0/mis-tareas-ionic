import { Directive, ElementRef, effect, inject, input } from '@angular/core';

/**
 * Hace "saltar" un número cuando cambia su valor (por ejemplo, el contador de tareas).
 * Reemplaza al truco @for (n of [valor]; track n), que destruía y volvía a crear el elemento
 * en cada cambio: Angular lo advertía en la consola (NG0956) por su costo de rendimiento.
 * Aquí el mismo elemento se anima con la Web Animations API, sin recrear nada.
 */
@Directive({
  selector: '[appSalto]',
})
export class SaltoDirective {
  readonly appSalto = input<unknown>();
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private primera = true;

  constructor() {
    effect(() => {
      this.appSalto();
      if (this.primera) {
        this.primera = false;
        return;
      }
      const reducido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reducido || typeof this.elemento.nativeElement.animate !== 'function') return;
      this.elemento.nativeElement.animate(
        [
          { transform: 'scale(0.6)', opacity: 0.3 },
          { transform: 'scale(1.2)', offset: 0.6 },
          { transform: 'scale(1)', opacity: 1 },
        ],
        { duration: 450, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
      );
    });
  }
}
