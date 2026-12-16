import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { RegistroService } from '../core/registro';
import { RendimientoService } from '../core/rendimiento';

import { AlmacenamientoService } from './almacenamiento.service';
import { AuthService } from './auth.service';

export type Prioridad = 'alta' | 'media' | 'baja';
export type Categoria = 'estudio' | 'trabajo' | 'personal' | 'hogar';
/** De dónde viene la tarea: creada en el dispositivo, importada de una API o descargada del servidor. */
export type Origen = 'local' | 'importada' | 'remota';

/** Ubicación registrada con el GPS al crear la tarea. */
export interface Ubicacion {
  latitud: number;
  longitud: number;
  /** Margen de error en metros. */
  precision: number;
  fecha: string;
  /** Dirección legible obtenida desde la API de OpenStreetMap. */
  direccion?: string | null;
}

export interface Tarea {
  id: number;
  titulo: string;
  descripcion: string;
  prioridad: Prioridad;
  categoria: Categoria;
  completada: boolean;
  /** Foto elegida por la persona usuaria (imagen comprimida en base64). */
  imagen?: string | null;
  /** Clave de un avatar ilustrado de la lista AVATARES. */
  avatar?: string | null;
  /** Lugar donde se creó la tarea. */
  ubicacion?: Ubicacion | null;
  /** Identificador de la tarea en el servidor de sincronización. */
  remotoId?: string | null;
  /** Indica si los últimos cambios ya se enviaron al servidor. */
  sincronizada?: boolean;
  origen?: Origen;
  /** Identificador de la tarea en la API externa, para no importarla dos veces. */
  idExterno?: number | null;
  creada: string;
  actualizada: string;
}

export interface NuevaTarea {
  titulo: string;
  descripcion: string;
  prioridad: Prioridad;
  categoria: Categoria;
  imagen?: string | null;
  avatar?: string | null;
  ubicacion?: Ubicacion | null;
  completada?: boolean;
  origen?: Origen;
  idExterno?: number | null;
}

export const PRIORIDADES: { valor: Prioridad; etiqueta: string }[] = [
  { valor: 'alta', etiqueta: 'Alta' },
  { valor: 'media', etiqueta: 'Media' },
  { valor: 'baja', etiqueta: 'Baja' },
];

export const CATEGORIAS: { valor: Categoria; etiqueta: string; icono: string }[] = [
  { valor: 'estudio', etiqueta: 'Estudio', icono: 'school-outline' },
  { valor: 'trabajo', etiqueta: 'Trabajo', icono: 'briefcase-outline' },
  { valor: 'personal', etiqueta: 'Personal', icono: 'heart-outline' },
  { valor: 'hogar', etiqueta: 'Hogar', icono: 'home-outline' },
];

export interface Avatar {
  clave: string;
  etiqueta: string;
  icono: string;
  fondo: string;
  color: string;
}

export const AVATARES: Avatar[] = [
  { clave: 'libro', etiqueta: 'Libro', icono: 'book-outline', fondo: '#ece1fa', color: '#8b6cc7' },
  { clave: 'cafe', etiqueta: 'Café', icono: 'cafe-outline', fondo: '#ffe6d1', color: '#c9783f' },
  { clave: 'estrella', etiqueta: 'Estrella', icono: 'star-outline', fondo: '#fff3c4', color: '#c49a1c' },
  { clave: 'corazon', etiqueta: 'Corazón', icono: 'heart-outline', fondo: '#ffe0ea', color: '#d0628c' },
  { clave: 'flor', etiqueta: 'Flor', icono: 'flower-outline', fondo: '#dcf5e7', color: '#3f9e6f' },
  { clave: 'musica', etiqueta: 'Música', icono: 'musical-notes-outline', fondo: '#dff1fd', color: '#4a8fc2' },
  { clave: 'deporte', etiqueta: 'Deporte', icono: 'barbell-outline', fondo: '#f9e1f6', color: '#b35aa6' },
  { clave: 'compras', etiqueta: 'Compras', icono: 'cart-outline', fondo: '#e4f6f3', color: '#2f9488' },
  { clave: 'cohete', etiqueta: 'Cohete', icono: 'rocket-outline', fondo: '#e8e7fb', color: '#6461c4' },
  { clave: 'planta', etiqueta: 'Planta', icono: 'leaf-outline', fondo: '#e9f7d9', color: '#5f9a2c' },
];

const CLAVE_HEREDADA = 'todo-list-tareas';
const CLAVE_MIGRACION = 'migracion-version-1';
const claveTareas = (usuarioId: string) => `tareas_${usuarioId}`;
const claveEliminaciones = (usuarioId: string) => `eliminaciones_${usuarioId}`;

/**
 * Servicio central de tareas (patrón Repositorio y Singleton).
 * Mantiene la lista de la persona que inició sesión, la guarda en el dispositivo
 * con Capacitor Preferences y lleva el registro de qué falta sincronizar.
 */
@Injectable({
  providedIn: 'root',
})
export class TareasService {
  private readonly almacen = inject(AlmacenamientoService);
  private readonly auth = inject(AuthService);
  private readonly registro = inject(RegistroService);
  private readonly rendimiento = inject(RendimientoService);

  private readonly _tareas = signal<Tarea[]>([]);
  private readonly _eliminaciones = signal<string[]>([]);
  private readonly _cargadas = signal(false);

  /** Lista de tareas de solo lectura para las páginas. */
  readonly tareas = this._tareas.asReadonly();
  readonly cargadas = this._cargadas.asReadonly();
  /** Tareas eliminadas en el dispositivo que aún falta borrar del servidor. */
  readonly eliminacionesPendientes = this._eliminaciones.asReadonly();
  /** Cantidad de tareas recuperadas de la versión anterior de la app. */
  readonly tareasRecuperadas = signal(0);
  /** Mensaje si no se pudo guardar en el dispositivo. */
  readonly errorGuardado = signal<string | null>(null);

  readonly total = computed(() => this._tareas().length);
  readonly completadas = computed(() => this._tareas().filter(t => t.completada).length);
  readonly pendientes = computed(() => this.total() - this.completadas());
  readonly progreso = computed(() => (this.total() ? this.completadas() / this.total() : 0));
  readonly porSincronizar = computed(
    () => this._tareas().filter(t => !t.sincronizada).length + this._eliminaciones().length,
  );

  private usuarioId: string | null = null;
  private versionCarga = 0;
  private ultimoId = 0;
  private colaGuardado: Promise<void> = Promise.resolve();

  constructor() {
    // Cada vez que cambia la persona que inició sesión, se cargan sus tareas.
    effect(() => {
      const usuario = this.auth.usuario();
      untracked(() => void this.cargarUsuario(usuario?.id ?? null));
    });
  }

  obtenerPorId(id: number): Tarea | undefined {
    return this._tareas().find(t => t.id === id);
  }

  obtenerPorRemotoId(remotoId: string): Tarea | undefined {
    return this._tareas().find(t => t.remotoId === remotoId);
  }

  existeIdExterno(idExterno: number): boolean {
    return this._tareas().some(t => t.idExterno === idExterno);
  }

  agregar(datos: NuevaTarea): Tarea {
    const tarea = this.crearTarea(datos);
    this.actualizarLista([tarea, ...this._tareas()]);
    return tarea;
  }

  /** Agrega varias tareas de una vez (por ejemplo, las importadas desde una API). */
  agregarVarias(lista: NuevaTarea[]): Tarea[] {
    const nuevas = lista.map(datos => this.crearTarea(datos));
    if (nuevas.length) this.actualizarLista([...nuevas, ...this._tareas()]);
    return nuevas;
  }

  editar(id: number, cambios: Partial<NuevaTarea> & { completada?: boolean }): void {
    this.modificar(id, t => ({
      ...t,
      ...cambios,
      titulo: (cambios.titulo ?? t.titulo).trim(),
      descripcion: (cambios.descripcion ?? t.descripcion).trim(),
    }));
  }

  alternar(id: number): void {
    this.modificar(id, t => ({ ...t, completada: !t.completada }));
  }

  establecerUbicacion(id: number, ubicacion: Ubicacion | null): void {
    this.modificar(id, t => ({ ...t, ubicacion }));
  }

  establecerDireccion(id: number, direccion: string): void {
    this.modificar(id, t => (t.ubicacion ? { ...t, ubicacion: { ...t.ubicacion, direccion } } : t));
  }

  eliminar(id: number): void {
    const tarea = this.obtenerPorId(id);
    if (tarea?.remotoId) this._eliminaciones.update(lista => [...lista, tarea.remotoId as string]);
    this.actualizarLista(this._tareas().filter(t => t.id !== id));
  }

  limpiarCompletadas(): number {
    const completadas = this._tareas().filter(t => t.completada);
    const remotas = completadas.map(t => t.remotoId).filter((r): r is string => !!r);
    if (remotas.length) this._eliminaciones.update(lista => [...lista, ...remotas]);
    this.actualizarLista(this._tareas().filter(t => !t.completada));
    return completadas.length;
  }

  // ---------- Operaciones usadas por la sincronización ----------

  /**
   * Marca una tarea como sincronizada, solo si no cambió mientras se enviaba.
   * Así no se pierden los cambios hechos durante la sincronización.
   */
  marcarSincronizada(id: number, remotoId: string, versionEnviada: string): void {
    this.actualizarLista(
      this._tareas().map(t =>
        t.id === id ? { ...t, remotoId, sincronizada: t.actualizada === versionEnviada } : t,
      ),
    );
  }

  confirmarEliminacionRemota(remotoId: string): void {
    this._eliminaciones.update(lista => lista.filter(r => r !== remotoId));
    this.guardar();
  }

  /** Agrega o actualiza tareas que vienen del servidor sin marcarlas como pendientes. */
  aplicarRemotas(lista: Tarea[]): void {
    if (!lista.length) return;
    const porRemotoId = new Map(lista.map(t => [t.remotoId, t]));
    const actualizadas = this._tareas().map(t => {
      const remota = t.remotoId ? porRemotoId.get(t.remotoId) : undefined;
      if (!remota) return t;
      porRemotoId.delete(t.remotoId);
      return { ...remota, id: t.id, imagen: t.imagen ?? null, sincronizada: true };
    });
    const nuevas = [...porRemotoId.values()].map(t => ({ ...t, id: this.nuevoId(), sincronizada: true }));
    this.actualizarLista([...nuevas, ...actualizadas]);
  }

  // ---------- Internos ----------
  private crearTarea(datos: NuevaTarea): Tarea {
    const ahora = new Date().toISOString();
    return {
      id: this.nuevoId(),
      titulo: datos.titulo.trim(),
      descripcion: datos.descripcion.trim(),
      prioridad: datos.prioridad,
      categoria: datos.categoria,
      completada: datos.completada ?? false,
      imagen: datos.imagen ?? null,
      avatar: datos.avatar ?? null,
      ubicacion: datos.ubicacion ?? null,
      remotoId: null,
      sincronizada: false,
      origen: datos.origen ?? 'local',
      idExterno: datos.idExterno ?? null,
      creada: ahora,
      actualizada: ahora,
    };
  }

  /** Aplica un cambio a una tarea, actualiza su fecha y la deja pendiente de sincronizar. */
  private modificar(id: number, cambio: (tarea: Tarea) => Tarea): void {
    const ahora = new Date().toISOString();
    this.actualizarLista(
      this._tareas().map(t => (t.id === id ? { ...cambio(t), actualizada: ahora, sincronizada: false } : t)),
    );
  }

  /** Identificador único aunque se creen varias tareas en el mismo milisegundo. */
  private nuevoId(): number {
    this.ultimoId = Math.max(Date.now(), this.ultimoId + 1);
    return this.ultimoId;
  }

  private async cargarUsuario(usuarioId: string | null): Promise<void> {
    const version = ++this.versionCarga;
    this.usuarioId = usuarioId;
    this._cargadas.set(false);

    if (!usuarioId) {
      this._tareas.set([]);
      this._eliminaciones.set([]);
      return;
    }

    const { guardadas, eliminaciones } = await this.rendimiento.medir('Carga y descifrado de tareas', async () => ({
      guardadas: await this.almacen.leerSeguro<Tarea[] | null>(claveTareas(usuarioId), null, usuarioId),
      eliminaciones: await this.almacen.leerSeguro<string[]>(claveEliminaciones(usuarioId), [], usuarioId),
    }));
    const lista = Array.isArray(guardadas) ? guardadas : await this.recuperarVersionAnterior();
    if (version !== this.versionCarga) return;

    this.ultimoId = Math.max(this.ultimoId, ...lista.map(t => t.id));
    this._tareas.set(lista);
    this._eliminaciones.set(Array.isArray(eliminaciones) ? eliminaciones : []);
    this._cargadas.set(true);
    this.registro.info('tareas', `Se cargaron ${lista.length} tarea(s) del dispositivo`);
    if (!Array.isArray(guardadas)) this.guardar();
  }

  /** La primera cuenta creada recibe las tareas guardadas por la versión anterior (localStorage). */
  private async recuperarVersionAnterior(): Promise<Tarea[]> {
    if (await this.almacen.leer<boolean>(CLAVE_MIGRACION, false)) return [];
    await this.almacen.guardar(CLAVE_MIGRACION, true);
    const anteriores = this.almacen.leerHeredado<Tarea[]>(CLAVE_HEREDADA);
    if (!Array.isArray(anteriores) || !anteriores.length) return [];
    this.almacen.eliminarHeredado(CLAVE_HEREDADA);
    this.tareasRecuperadas.set(anteriores.length);
    return anteriores.map(t => ({ ...t, sincronizada: false, remotoId: null, origen: 'local' as Origen }));
  }

  private actualizarLista(lista: Tarea[]): void {
    this._tareas.set(lista);
    this.guardar();
  }

  /** Guarda en el dispositivo, en orden, para que una escritura antigua no pise a una nueva. */
  private guardar(): void {
    const usuarioId = this.usuarioId;
    if (!usuarioId) return;
    const tareas = this._tareas();
    const eliminaciones = this._eliminaciones();
    this.colaGuardado = this.colaGuardado.then(async () => {
      try {
        await this.almacen.guardarSeguro(claveTareas(usuarioId), tareas, usuarioId);
        await this.almacen.guardarSeguro(claveEliminaciones(usuarioId), eliminaciones, usuarioId);
        this.errorGuardado.set(null);
      } catch (error) {
        this.registro.error('tareas', 'No se pudieron guardar las tareas en el dispositivo', error);
        this.errorGuardado.set('No se pudo guardar en el dispositivo. Puede que no quede espacio disponible');
      }
    });
  }

  /** Espera a que terminen las escrituras pendientes (útil en pruebas). */
  esperarGuardado(): Promise<void> {
    return this.colaGuardado;
  }
}
