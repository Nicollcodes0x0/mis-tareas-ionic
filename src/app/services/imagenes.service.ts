import { Injectable } from '@angular/core';

/**
 * Procesa imágenes en el dispositivo: las reduce y las convierte a JPEG
 * para que ocupen poco espacio al guardarlas.
 */
@Injectable({
  providedIn: 'root',
})
export class ImagenesService {
  comprimir(origen: string, ladoMaximo = 640, calidad = 0.8): Promise<string> {
    return new Promise((resolver, rechazar) => {
      const imagen = new Image();
      imagen.crossOrigin = 'anonymous';
      imagen.onerror = () => rechazar(new Error('No se pudo leer la imagen'));
      imagen.onload = () => {
        const escala = Math.min(1, ladoMaximo / Math.max(imagen.naturalWidth, imagen.naturalHeight));
        const lienzo = document.createElement('canvas');
        lienzo.width = Math.max(1, Math.round(imagen.naturalWidth * escala));
        lienzo.height = Math.max(1, Math.round(imagen.naturalHeight * escala));
        const contexto = lienzo.getContext('2d');
        if (!contexto) {
          rechazar(new Error('No se pudo procesar la imagen'));
          return;
        }
        contexto.fillStyle = '#ffffff';
        contexto.fillRect(0, 0, lienzo.width, lienzo.height);
        contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
        resolver(lienzo.toDataURL('image/jpeg', calidad));
      };
      imagen.src = origen;
    });
  }
}
