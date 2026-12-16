import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, map } from 'rxjs';

import { environment } from '../../environments/environment';
import { ErrorApi } from '../core/errores';
import { reintentar } from '../core/http';
import { esTareaRemotaValida, limpiarTexto } from '../core/validacion';

import type { Categoria, Prioridad, Tarea } from './tareas.service';

/** Forma de una tarea en el servidor. No incluye la foto, que se queda solo en el dispositivo. */
export interface TareaRemota {
  id?: string;
  usuario: string;
  titulo: string;
  descripcion: string;
  prioridad: Prioridad;
  categoria: Categoria;
  completada: boolean;
  avatar: string | null;
  ubicacion: { latitud: number; longitud: number; precision: number; fecha: string; direccion: string | null } | null;
  origen: string;
  idExterno: number | null;
  creada: string;
  actualizada: string;
}

/** Convierte una tarea local al formato del servidor (DTO). */
export function aRemota(tarea: Tarea, usuarioId: string): TareaRemota {
  return {
    ...(tarea.remotoId ? { id: tarea.remotoId } : {}),
    usuario: usuarioId,
    titulo: tarea.titulo,
    descripcion: tarea.descripcion,
    prioridad: tarea.prioridad,
    categoria: tarea.categoria,
    completada: tarea.completada,
    avatar: tarea.avatar ?? null,
    ubicacion: tarea.ubicacion
      ? {
          latitud: tarea.ubicacion.latitud,
          longitud: tarea.ubicacion.longitud,
          precision: tarea.ubicacion.precision,
          fecha: tarea.ubicacion.fecha,
          direccion: tarea.ubicacion.direccion ?? null,
        }
      : null,
    origen: tarea.origen ?? 'local',
    idExterno: tarea.idExterno ?? null,
    creada: tarea.creada,
    actualizada: tarea.actualizada,
  };
}

/** Convierte una tarea recibida del servidor (ya validada) al formato local, limpiando los textos. */
export function aLocal(remota: TareaRemota & { id: string }): Tarea {
  return {
    id: 0,
    remotoId: remota.id,
    titulo: limpiarTexto(remota.titulo, 60),
    descripcion: limpiarTexto(remota.descripcion, 140),
    prioridad: remota.prioridad,
    categoria: remota.categoria,
    completada: remota.completada,
    imagen: null,
    avatar: typeof remota.avatar === 'string' ? limpiarTexto(remota.avatar, 20) : null,
    ubicacion: remota.ubicacion
      ? {
          latitud: remota.ubicacion.latitud,
          longitud: remota.ubicacion.longitud,
          precision: remota.ubicacion.precision,
          fecha: typeof remota.ubicacion.fecha === 'string' ? remota.ubicacion.fecha : remota.creada,
          direccion: remota.ubicacion.direccion ? limpiarTexto(remota.ubicacion.direccion, 120) : null,
        }
      : null,
    sincronizada: true,
    origen: 'remota',
    idExterno: Number.isInteger(remota.idExterno) ? remota.idExterno : null,
    creada: remota.creada,
    actualizada: remota.actualizada,
  };
}

/**
 * Cliente del servidor de sincronización (json-server).
 * Cada respuesta se valida antes de usarse; las peticiones idempotentes
 * se reintentan automáticamente si el error es temporal.
 */
@Injectable({
  providedIn: 'root',
})
export class ApiTareasService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.api.sincronizacion}/tareas`;

  listar(usuarioId: string): Promise<(TareaRemota & { id: string })[]> {
    const parametros = new HttpParams().set('usuario', usuarioId);
    return firstValueFrom(
      this.http.get<unknown>(this.base, { params: parametros }).pipe(
        reintentar(),
        map(respuesta => {
          if (!Array.isArray(respuesta)) throw new ErrorApi('El servidor respondió con un formato inesperado', 200);
          // Solo se aceptan tareas válidas y de esta persona.
          return respuesta.filter(
            (t): t is TareaRemota & { id: string } => esTareaRemotaValida(t) && (t as TareaRemota).usuario === usuarioId,
          );
        }),
      ),
    );
  }

  /** POST no se reintenta automáticamente para no crear tareas duplicadas. */
  crear(tarea: TareaRemota): Promise<TareaRemota & { id: string }> {
    const { id: _ignorado, ...cuerpo } = tarea;
    return firstValueFrom(this.http.post<unknown>(this.base, cuerpo).pipe(map(r => this.validar(r))));
  }

  actualizar(remotoId: string, tarea: TareaRemota): Promise<TareaRemota & { id: string }> {
    return firstValueFrom(
      this.http
        .put<unknown>(`${this.base}/${encodeURIComponent(remotoId)}`, { ...tarea, id: remotoId })
        .pipe(reintentar(), map(r => this.validar(r))),
    );
  }

  /** Si la tarea ya no existe en el servidor (404), se considera eliminada. */
  async eliminar(remotoId: string): Promise<void> {
    try {
      await firstValueFrom(this.http.delete(`${this.base}/${encodeURIComponent(remotoId)}`).pipe(reintentar()));
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 404) return;
      throw error;
    }
  }

  private validar(respuesta: unknown): TareaRemota & { id: string } {
    if (!esTareaRemotaValida(respuesta)) throw new ErrorApi('El servidor devolvió una tarea no válida', 200);
    return respuesta as TareaRemota & { id: string };
  }
}
