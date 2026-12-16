import type { OnDestroy, WritableSignal} from '@angular/core';
import { Component, computed, effect, input, signal } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { heart } from 'ionicons/icons';

import type { Animo, Etapa } from '../../services/mascota.service';

/** Colores del cuerpo según el ánimo de la mascota. */
const COLORES: Record<Animo, { claro: string; oscuro: string; panza: string }> = {
  feliz: { claro: '#c6f2da', oscuro: '#8fdcb3', panza: '#effbf4' },
  contento: { claro: '#d4f1e9', oscuro: '#a5dcca', panza: '#f1faf6' },
  hambriento: { claro: '#ffe6cf', oscuro: '#f8c79c', panza: '#fff6ec' },
  dormido: { claro: '#e6e0f0', oscuro: '#c6bad8', panza: '#f5f2fa' },
};

/**
 * Personaje de la mascota, dibujado con SVG.
 * Su cara, color y accesorios cambian según el ánimo y la etapa,
 * y reacciona con animaciones cuando come o la acarician.
 */
@Component({
  selector: 'app-mascota',
  templateUrl: './mascota.component.html',
  styleUrls: ['./mascota.component.scss'],
  imports: [IonIcon],
  host: {
    '[style.--tamano.px]': 'tamano()',
    '[class.comiendo]': 'comiendo()',
    '[class.alegre]': 'alegre()',
    '[attr.data-animo]': 'animo()',
  },
})
export class MascotaComponent implements OnDestroy {
  readonly animo = input<Animo>('feliz');
  readonly etapa = input<Etapa>('bebe');
  readonly tamano = input(160);
  /** Momento de la última comida (para animar). */
  readonly alimentadaEn = input(0);
  /** Momento de la última caricia (para animar). */
  readonly acariciadaEn = input(0);

  readonly comiendo = signal(false);
  readonly alegre = signal(false);
  /** Cambia cada vez que hay una reacción, para volver a dibujar los corazones. */
  readonly reaccion = signal(0);

  readonly colores = computed(() => COLORES[this.animo()]);
  readonly idGradiente = `cuerpo-${Math.random().toString(36).slice(2, 9)}`;

  private temporizadores: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    addIcons({ heart });

    effect(() => this.reaccionar(this.alimentadaEn(), this.comiendo, 1400));
    effect(() => this.reaccionar(this.acariciadaEn(), this.alegre, 1000));
  }

  ngOnDestroy(): void {
    this.temporizadores.forEach(clearTimeout);
  }

  /** Activa una animación solo si el evento acaba de ocurrir. */
  private reaccionar(momento: number, estado: WritableSignal<boolean>, duracion: number): void {
    if (!momento || Date.now() - momento > 2000) return;
    estado.set(true);
    this.reaccion.set(momento);
    this.temporizadores.push(setTimeout(() => estado.set(false), duracion));
  }
}
