import { Injectable, inject } from '@angular/core';

import { ErrorUbicacion, PermisoCanceladoError, PermisoDenegadoError } from '../core/errores';
import { GEOLOCALIZACION } from '../core/plugins';
import { RegistroService } from '../core/registro';
import { RendimientoService } from '../core/rendimiento';
import { validarCoordenadas } from '../core/validacion';

import { PermisosService } from './permisos.service';
import type { Ubicacion } from './tareas.service';

/** Opciones del GPS: alta precisión, máximo 10 segundos de espera y lecturas de hasta 30 segundos de antigüedad. */
export const OPCIONES_GPS = { enableHighAccuracy: true, timeout: 10_000, maximumAge: 30_000 } as const;

/**
 * Obtiene la ubicación del dispositivo con el plugin Geolocation de Capacitor
 * y valida que las coordenadas sean correctas antes de guardarlas.
 */
@Injectable({
  providedIn: 'root',
})
export class UbicacionService {
  private readonly geolocalizacion = inject(GEOLOCALIZACION);
  private readonly permisos = inject(PermisosService);
  private readonly registro = inject(RegistroService);
  private readonly rendimiento = inject(RendimientoService);

  async obtenerUbicacionActual(): Promise<Ubicacion> {
    await this.permisos.asegurar('ubicacion');

    let posicion;
    const inicio = performance.now();
    try {
      posicion = await this.geolocalizacion.getCurrentPosition(OPCIONES_GPS);
    } catch (error) {
      const traducido = this.traducirError(error);
      this.registro.advertencia('gps', `No se obtuvo la ubicación: ${traducido.message}`, error);
      throw traducido;
    } finally {
      this.rendimiento.registrarOperacion('Lectura del GPS', performance.now() - inicio);
    }

    const coordenadas = validarCoordenadas(
      posicion?.coords?.latitude,
      posicion?.coords?.longitude,
      posicion?.coords?.accuracy,
    );
    if (!coordenadas) {
      this.registro.advertencia('gps', 'Lectura descartada por coordenadas no válidas', posicion?.coords);
      throw new ErrorUbicacion('El GPS entregó una ubicación no válida');
    }
    this.registro.info('gps', `Ubicación obtenida con precisión de ${coordenadas.precision} m`);

    const marcaTiempo = Number.isFinite(posicion.timestamp) ? posicion.timestamp : Date.now();
    return { ...coordenadas, fecha: new Date(marcaTiempo).toISOString(), direccion: null };
  }

  /** Convierte los errores del GPS (nativos o del navegador) en mensajes claros. */
  traducirError(error: unknown): Error {
    if (error instanceof PermisoDenegadoError || error instanceof PermisoCanceladoError) return error;
    const codigo = (error as { code?: number | string })?.code;
    const mensaje = error instanceof Error ? error.message : String((error as { message?: string })?.message ?? '');

    if (codigo === 1 || /denied|permission/i.test(mensaje)) {
      this.permisos.marcarDenegado('ubicacion');
      return new PermisoDenegadoError('No se concedió el permiso de ubicación');
    }
    if (codigo === 3 || /timeout|time out|timed out/i.test(mensaje)) {
      return new ErrorUbicacion('El GPS tardó demasiado. Intenta en un lugar más abierto');
    }
    if (/disabled|not enabled|services/i.test(mensaje)) {
      return new ErrorUbicacion('Activa la ubicación (GPS) de tu dispositivo');
    }
    return new ErrorUbicacion('No se pudo obtener tu ubicación');
  }
}
