import { HttpClient, HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { TIEMPO_ESPERA } from '../core/http';
import { limpiarTexto, validarCoordenadas } from '../core/validacion';

interface RespuestaNominatim {
  display_name?: unknown;
  address?: Record<string, unknown>;
}

/** Espera mínima entre consultas, según la política de uso de Nominatim (1 por segundo). */
export const ESPERA_ENTRE_CONSULTAS_MS = 1100;

/** Arma una dirección corta y legible a partir de la respuesta de Nominatim. */
export function armarDireccion(respuesta: RespuestaNominatim): string | null {
  const a = respuesta?.address ?? {};
  const texto = (clave: string) => limpiarTexto(a[clave], 60);
  const calle = [texto('road') || texto('pedestrian') || texto('footway'), texto('house_number')].filter(Boolean).join(' ');
  const sector = texto('suburb') || texto('neighbourhood') || texto('quarter');
  const ciudad = texto('city') || texto('town') || texto('village') || texto('municipality');
  const partes = [calle, sector, ciudad].filter(Boolean);
  if (partes.length) return [...new Set(partes)].join(', ').slice(0, 120);
  const completa = limpiarTexto(respuesta?.display_name, 120);
  return completa || null;
}

/**
 * Obtiene datos adicionales para cada tarea: convierte las coordenadas del GPS
 * en una dirección usando la API pública de OpenStreetMap (Nominatim).
 * Guarda en caché los resultados y respeta el límite de una consulta por segundo.
 */
@Injectable({
  providedIn: 'root',
})
export class GeocodificacionService {
  private readonly http = inject(HttpClient);
  private readonly cache = new Map<string, string | null>();
  private cola: Promise<unknown> = Promise.resolve();
  private ultimaConsulta = 0;

  /** Devuelve la dirección, o null si no se pudo obtener (la tarea igual conserva sus coordenadas). */
  obtenerDireccion(latitud: number, longitud: number): Promise<string | null> {
    const coordenadas = validarCoordenadas(latitud, longitud, 0);
    if (!coordenadas) return Promise.resolve(null);

    const clave = `${coordenadas.latitud.toFixed(4)},${coordenadas.longitud.toFixed(4)}`;
    if (this.cache.has(clave)) return Promise.resolve(this.cache.get(clave) ?? null);

    const consulta = this.cola.then(() => this.consultar(clave, coordenadas.latitud, coordenadas.longitud));
    this.cola = consulta.catch(() => undefined);
    return consulta;
  }

  private async consultar(clave: string, latitud: number, longitud: number): Promise<string | null> {
    if (this.cache.has(clave)) return this.cache.get(clave) ?? null;

    const espera = this.ultimaConsulta + ESPERA_ENTRE_CONSULTAS_MS - Date.now();
    if (espera > 0) await new Promise(resolver => setTimeout(resolver, espera));
    this.ultimaConsulta = Date.now();

    const parametros = new HttpParams()
      .set('format', 'jsonv2')
      .set('lat', latitud)
      .set('lon', longitud)
      .set('zoom', 18)
      .set('accept-language', 'es');

    try {
      const respuesta = await firstValueFrom(
        this.http.get<RespuestaNominatim>(`${environment.api.geocodificacion}/reverse`, {
          params: parametros,
          context: new HttpContext().set(TIEMPO_ESPERA, 8000),
        }),
      );
      const direccion = armarDireccion(respuesta);
      this.cache.set(clave, direccion);
      return direccion;
    } catch {
      return null;
    }
  }
}
