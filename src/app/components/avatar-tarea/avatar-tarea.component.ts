import { Component, computed, input } from '@angular/core';
import { IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bookOutline, cafeOutline, starOutline, heartOutline, flowerOutline,
  musicalNotesOutline, barbellOutline, cartOutline, rocketOutline, leafOutline,
  schoolOutline, briefcaseOutline, homeOutline
} from 'ionicons/icons';

import type { Categoria } from '../../services/tareas.service';
import { AVATARES, CATEGORIAS } from '../../services/tareas.service';

/**
 * Componente reutilizable que muestra la imagen de una tarea.
 * Prioridad de visualización: foto subida → avatar elegido → ícono de la categoría.
 */
@Component({
  selector: 'app-avatar-tarea',
  templateUrl: './avatar-tarea.component.html',
  styleUrls: ['./avatar-tarea.component.scss'],
  imports: [IonIcon],
  host: {
    '[style.--tamano.px]': 'tamano()',
  },
})
export class AvatarTareaComponent {
  readonly imagen = input<string | null | undefined>(null);
  readonly avatar = input<string | null | undefined>(null);
  readonly categoria = input<Categoria>('estudio');
  readonly tamano = input(52);

  readonly datosAvatar = computed(() => {
    const elegido = AVATARES.find(a => a.clave === this.avatar());
    if (elegido) return elegido;

    const categoria = CATEGORIAS.find(c => c.valor === this.categoria());
    return {
      icono: categoria?.icono ?? 'book-outline',
      fondo: '#f1ecfa',
      color: '#8b6cc7',
    };
  });

  constructor() {
    addIcons({
      bookOutline, cafeOutline, starOutline, heartOutline, flowerOutline,
      musicalNotesOutline, barbellOutline, cartOutline, rocketOutline, leafOutline,
      schoolOutline, briefcaseOutline, homeOutline
    });
  }
}
