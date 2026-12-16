import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { ErrorApi } from '../core/errores';
import { reintentar } from '../core/http';
import { type TodoExterno, capitalizar, esTodoExterno, limpiarTexto } from '../core/validacion';

import type { Categoria, NuevaTarea, Prioridad } from './tareas.service';
import { TareasService } from './tareas.service';

export interface ResultadoImportacion {
  importadas: number;
  duplicadas: number;
  invalidas: number;
}

interface UsuarioExterno {
  id: number;
  name: string;
}

const PRIORIDADES: Prioridad[] = ['alta', 'media', 'baja'];
const CATEGORIAS: Categoria[] = ['estudio', 'trabajo', 'personal', 'hogar'];

/** Convierte una tarea de JSONPlaceholder en una tarea de la app. */
export function convertirTodo(todo: TodoExterno, responsable?: string): NuevaTarea {
  const descripcion = responsable
    ? `Importada desde JSONPlaceholder. Responsable: ${limpiarTexto(responsable, 60)}`
    : 'Importada desde JSONPlaceholder';
  return {
    titulo: capitalizar(limpiarTexto(todo.title, 60)),
    descripcion: descripcion.slice(0, 140),
    prioridad: PRIORIDADES[todo.id % PRIORIDADES.length],
    categoria: CATEGORIAS[todo.userId % CATEGORIAS.length],
    completada: todo.completed,
    origen: 'importada',
    idExterno: todo.id,
  };
}

/**
 * Importa tareas desde la API pública JSONPlaceholder.
 * Además obtiene datos adicionales (el nombre del responsable) desde /users.
 * Valida cada elemento recibido y evita importar dos veces la misma tarea.
 */
@Injectable({
  providedIn: 'root',
})
export class ImportacionService {
  private readonly http = inject(HttpClient);
  private readonly tareas = inject(TareasService);
  private readonly base = environment.api.importacion;
  private responsables: Map<number, string> | null = null;

  async importar(cantidad: number): Promise<ResultadoImportacion> {
    const limite = Math.min(Math.max(Math.trunc(cantidad) || 1, 1), 20);
    // Se piden más de las necesarias para poder saltar las ya importadas.
    const desde = this.tareas.tareas().filter(t => t.idExterno).length;
    const parametros = new HttpParams().set('_start', desde).set('_limit', limite);

    const respuesta = await firstValueFrom(
      this.http.get<unknown>(`${this.base}/todos`, { params: parametros }).pipe(reintentar()),
    );
    if (!Array.isArray(respuesta)) throw new ErrorApi('La API respondió con un formato inesperado', 200);

    const validas = respuesta.filter(esTodoExterno);
    const nuevas = validas.filter(todo => !this.tareas.existeIdExterno(todo.id));
    const responsables = await this.obtenerResponsables();

    this.tareas.agregarVarias(nuevas.map(todo => convertirTodo(todo, responsables.get(todo.userId))));

    return {
      importadas: nuevas.length,
      duplicadas: validas.length - nuevas.length,
      invalidas: respuesta.length - validas.length,
    };
  }

  /** Datos adicionales: nombres de los responsables. Si falla, se importa igual sin ese dato. */
  private async obtenerResponsables(): Promise<Map<number, string>> {
    if (this.responsables) return this.responsables;
    try {
      const usuarios = await firstValueFrom(this.http.get<unknown>(`${this.base}/users`));
      const mapa = new Map<number, string>();
      if (Array.isArray(usuarios)) {
        for (const u of usuarios as UsuarioExterno[]) {
          if (Number.isInteger(u?.id) && typeof u?.name === 'string') mapa.set(u.id, limpiarTexto(u.name, 60));
        }
      }
      this.responsables = mapa;
      return mapa;
    } catch {
      return new Map();
    }
  }
}
