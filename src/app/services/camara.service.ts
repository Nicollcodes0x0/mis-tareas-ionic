import { Injectable, inject } from '@angular/core';
import { CameraDirection, type MediaResult, MediaTypeSelection } from '@capacitor/camera';

import { ErrorCamara, PermisoCanceladoError, PermisoDenegadoError } from '../core/errores';
import { CAMARA } from '../core/plugins';
import { RegistroService } from '../core/registro';
import { RendimientoService } from '../core/rendimiento';
import { esImagenDataUrl, tamanoDataUrl } from '../core/validacion';

import { ImagenesService } from './imagenes.service';
import { PermisosService } from './permisos.service';

/** Tamaño máximo permitido para una foto ya procesada (1,5 MB). */
export const TAMANO_MAXIMO_FOTO = 1.5 * 1024 * 1024;

/** Detecta si la persona cerró la cámara o la galería sin elegir una foto. */
export function esCancelacion(error: unknown): boolean {
  const mensaje = error instanceof Error ? error.message : String(error ?? '');
  return /cancel/i.test(mensaje);
}

/**
 * Captura de imágenes con el plugin Camera de Capacitor.
 * Pide el permiso cuando corresponde, reduce la foto para optimizar el rendimiento
 * y valida que el resultado sea una imagen correcta antes de adjuntarla a la tarea.
 */
@Injectable({
  providedIn: 'root',
})
export class CamaraService {
  private readonly camara = inject(CAMARA);
  private readonly permisos = inject(PermisosService);
  private readonly imagenes = inject(ImagenesService);
  private readonly registro = inject(RegistroService);
  private readonly rendimiento = inject(RendimientoService);

  /**
   * Abre la cámara del dispositivo.
   * Devuelve la foto como data URL, o null si la persona canceló.
   */
  async tomarFoto(): Promise<string | null> {
    await this.permisos.asegurar('camara');
    try {
      const resultado = await this.camara.takePhoto({
        quality: 70,
        targetWidth: 1024,
        targetHeight: 1024,
        correctOrientation: true,
        saveToGallery: false,
        cameraDirection: CameraDirection.Rear,
      });
      return await this.procesar(resultado);
    } catch (error) {
      return this.manejarError(error, 'camara');
    }
  }

  /** Abre la galería de fotos del dispositivo. */
  async elegirDeGaleria(): Promise<string | null> {
    try {
      const { results } = await this.camara.chooseFromGallery({
        mediaType: MediaTypeSelection.Photo,
        allowMultipleSelection: false,
        quality: 70,
        targetWidth: 1024,
        targetHeight: 1024,
      });
      if (!results?.length) return null;
      return await this.procesar(results[0]);
    } catch (error) {
      return this.manejarError(error, 'galeria');
    }
  }

  /** Convierte el resultado del plugin en una imagen liviana y validada. */
  async procesar(resultado: MediaResult): Promise<string> {
    const origen = resultado.webPath ?? (resultado.thumbnail ? `data:image/jpeg;base64,${resultado.thumbnail}` : null);
    if (!origen) throw new ErrorCamara('La cámara no entregó ninguna imagen');

    let foto: string;
    try {
      foto = await this.rendimiento.medir('Compresión de la foto', () => this.imagenes.comprimir(origen, 640, 0.8));
    } catch (error) {
      this.registro.error('camara', 'No se pudo procesar la imagen', error);
      throw new ErrorCamara('No se pudo procesar la imagen');
    }
    if (!esImagenDataUrl(foto)) throw new ErrorCamara('El archivo no es una imagen válida');
    if (tamanoDataUrl(foto) > TAMANO_MAXIMO_FOTO) throw new ErrorCamara('La imagen es demasiado grande');
    this.registro.info('camara', `Foto lista: ${Math.round(tamanoDataUrl(foto) / 1024)} KB`);
    return foto;
  }

  private manejarError(error: unknown, origen: 'camara' | 'galeria'): null {
    if (esCancelacion(error)) {
      this.registro.info('camara', `La persona cerró la ${origen === 'camara' ? 'cámara' : 'galería'} sin elegir una foto`);
      return null;
    }
    this.registro.advertencia('camara', `Error al usar la ${origen === 'camara' ? 'cámara' : 'galería'}`, error);
    if (error instanceof ErrorCamara || error instanceof PermisoDenegadoError || error instanceof PermisoCanceladoError) {
      throw error;
    }
    const mensaje = error instanceof Error ? error.message : '';
    if (/permission|denied|NotAllowed/i.test(mensaje)) {
      this.permisos.marcarDenegado('camara');
      throw new PermisoDenegadoError('No se concedió el permiso de cámara');
    }
    if (/no camera|NotFound|device/i.test(mensaje)) {
      throw new ErrorCamara('No se encontró una cámara en este dispositivo');
    }
    throw new ErrorCamara(origen === 'camara' ? 'No se pudo usar la cámara' : 'No se pudo abrir la galería');
  }
}
