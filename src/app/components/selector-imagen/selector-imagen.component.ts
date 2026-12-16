import { Component, inject, input, model, signal } from '@angular/core';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { cameraOutline, closeCircle, imagesOutline } from 'ionicons/icons';

import { PermisoCanceladoError, mensajeDeError } from '../../core/errores';
import { CamaraService } from '../../services/camara.service';
import type { Categoria } from '../../services/tareas.service';
import { AVATARES } from '../../services/tareas.service';
import { AvatarTareaComponent } from '../avatar-tarea/avatar-tarea.component';

/**
 * Componente reutilizable para elegir la imagen de una tarea:
 * tomar una foto con la cámara del dispositivo, elegirla de la galería o usar un avatar.
 * Usa model() para enlazar los valores en ambas direcciones con la página que lo contiene.
 */
@Component({
  selector: 'app-selector-imagen',
  templateUrl: './selector-imagen.component.html',
  styleUrls: ['./selector-imagen.component.scss'],
  imports: [IonButton, IonIcon, IonSpinner, AvatarTareaComponent],
})
export class SelectorImagenComponent {
  private readonly camara = inject(CamaraService);

  readonly imagen = model<string | null | undefined>(null);
  readonly avatar = model<string | null | undefined>(null);
  readonly categoria = input<Categoria>('estudio');

  readonly avatares = AVATARES;
  readonly cargando = signal<'camara' | 'galeria' | null>(null);
  readonly error = signal('');

  constructor() {
    addIcons({ cameraOutline, closeCircle, imagesOutline });
  }

  tomarFoto(): Promise<void> {
    return this.obtener('camara', () => this.camara.tomarFoto());
  }

  elegirDeGaleria(): Promise<void> {
    return this.obtener('galeria', () => this.camara.elegirDeGaleria());
  }

  elegirAvatar(clave: string): void {
    this.avatar.set(this.avatar() === clave ? null : clave);
    this.imagen.set(null);
  }

  quitarImagen(): void {
    this.imagen.set(null);
  }

  private async obtener(origen: 'camara' | 'galeria', accion: () => Promise<string | null>): Promise<void> {
    if (this.cargando()) return;
    this.error.set('');
    this.cargando.set(origen);
    try {
      const foto = await accion();
      if (foto) {
        this.imagen.set(foto);
        this.avatar.set(null);
      }
    } catch (error) {
      if (!(error instanceof PermisoCanceladoError)) this.error.set(mensajeDeError(error, 'No se pudo obtener la foto'));
    } finally {
      this.cargando.set(null);
    }
  }
}
