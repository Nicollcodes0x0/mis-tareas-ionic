import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { ErrorApi, mensajeDeError } from '../core/errores';
import { RegistroService } from '../core/registro';

import { AlmacenamientoService } from './almacenamiento.service';
import { ApiTareasService, aLocal, aRemota } from './api-tareas.service';
import { AuthService } from './auth.service';
import { TareasService } from './tareas.service';

export type EstadoSincronizacion = 'inactivo' | 'sincronizando' | 'sincronizado' | 'error' | 'sin-conexion';

export interface ResultadoSincronizacion {
  subidas: number;
  descargadas: number;
  eliminadas: number;
  fallidas: number;
}

export interface EventoSincronizacion {
  fecha: string;
  tipo: 'ok' | 'error' | 'info';
  detalle: string;
}

const CLAVE_AUTOMATICA = 'sincronizacion-automatica';
/** Cada cuánto se revisan cambios del servidor mientras la app está abierta. */
export const INTERVALO_REVISION_MS = 30_000;
/** Espera después de un cambio antes de sincronizar, para agrupar varios cambios seguidos. */
export const ESPERA_CAMBIOS_MS = 2_000;

/**
 * Sincroniza las tareas del dispositivo con el servidor.
 * Funciona sin conexión: los cambios quedan en cola y se envían al recuperar internet.
 * También revisa periódicamente si hay cambios nuevos en el servidor.
 */
@Injectable({
  providedIn: 'root',
})
export class SincronizacionService {
  private readonly api = inject(ApiTareasService);
  private readonly tareas = inject(TareasService);
  private readonly auth = inject(AuthService);
  private readonly almacen = inject(AlmacenamientoService);
  private readonly registroApp = inject(RegistroService);

  readonly estado = signal<EstadoSincronizacion>('inactivo');
  readonly mensaje = signal('Aún no se ha sincronizado');
  readonly ultimaSincronizacion = signal<string | null>(null);
  readonly enLinea = signal(typeof navigator === 'undefined' ? true : navigator.onLine);
  readonly automatica = signal(true);
  readonly historial = signal<EventoSincronizacion[]>([]);
  readonly pendientes = this.tareas.porSincronizar;
  readonly sincronizando = computed(() => this.estado() === 'sincronizando');

  private enCurso: Promise<ResultadoSincronizacion> | null = null;
  private temporizadorCambios?: ReturnType<typeof setTimeout>;
  private temporizadorRevision?: ReturnType<typeof setInterval>;

  constructor() {
    void this.almacen.leer<boolean>(CLAVE_AUTOMATICA, true).then(valor => this.automatica.set(valor !== false));

    const alConectar = () => {
      this.registroApp.info('red', 'Se recuperó la conexión a internet');
      this.enLinea.set(true);
      if (this.automatica()) void this.sincronizar();
    };
    const alDesconectar = () => {
      this.registroApp.advertencia('red', 'Se perdió la conexión: los cambios quedan en cola');
      this.enLinea.set(false);
      this.estado.set('sin-conexion');
      this.mensaje.set('Sin conexión. Los cambios se guardan en el dispositivo');
    };
    window.addEventListener('online', alConectar);
    window.addEventListener('offline', alDesconectar);

    // Si hay cambios pendientes, se sincroniza automáticamente unos segundos después.
    effect(() => {
      const pendientes = this.pendientes();
      const listo = this.automatica() && this.enLinea() && this.auth.autenticado() && this.tareas.cargadas();
      untracked(() => {
        clearTimeout(this.temporizadorCambios);
        if (listo && pendientes > 0) {
          this.temporizadorCambios = setTimeout(() => void this.sincronizar(), ESPERA_CAMBIOS_MS);
        }
      });
    });

    // Revisión periódica de cambios en el servidor mientras haya sesión.
    effect(() => {
      const activo = this.automatica() && this.auth.autenticado();
      untracked(() => {
        clearInterval(this.temporizadorRevision);
        if (activo) {
          this.temporizadorRevision = setInterval(() => {
            if (this.enLinea() && this.tareas.cargadas()) void this.sincronizar();
          }, INTERVALO_REVISION_MS);
        }
      });
    });

    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('online', alConectar);
      window.removeEventListener('offline', alDesconectar);
      clearTimeout(this.temporizadorCambios);
      clearInterval(this.temporizadorRevision);
    });
  }

  async cambiarAutomatica(valor: boolean): Promise<void> {
    this.automatica.set(valor);
    await this.almacen.guardar(CLAVE_AUTOMATICA, valor);
  }

  /** Sincroniza ahora. Si ya hay una sincronización en curso, espera esa misma. */
  sincronizar(): Promise<ResultadoSincronizacion> {
    this.enCurso ??= this.ejecutar().finally(() => (this.enCurso = null));
    return this.enCurso;
  }

  private async ejecutar(): Promise<ResultadoSincronizacion> {
    const resultado: ResultadoSincronizacion = { subidas: 0, descargadas: 0, eliminadas: 0, fallidas: 0 };
    const usuario = this.auth.usuario();
    if (!usuario) return resultado;

    if (!this.enLinea()) {
      this.estado.set('sin-conexion');
      this.mensaje.set('Sin conexión. Los cambios se enviarán al recuperar internet');
      return resultado;
    }

    this.estado.set('sincronizando');
    this.mensaje.set('Sincronizando...');

    try {
      // 1. Borra en el servidor las tareas eliminadas en el dispositivo.
      for (const remotoId of [...this.tareas.eliminacionesPendientes()]) {
        await this.api.eliminar(remotoId);
        this.tareas.confirmarEliminacionRemota(remotoId);
        resultado.eliminadas++;
      }

      // 2. Envía las tareas nuevas o modificadas.
      for (const tarea of this.tareas.tareas().filter(t => !t.sincronizada)) {
        try {
          const dto = aRemota(tarea, usuario.id);
          let guardada;
          if (tarea.remotoId) {
            try {
              guardada = await this.api.actualizar(tarea.remotoId, dto);
            } catch (error) {
              // Si ya no existe en el servidor, se vuelve a crear.
              if (!(error instanceof ErrorApi && error.estado === 404)) throw error;
              guardada = await this.api.crear(dto);
            }
          } else {
            guardada = await this.api.crear(dto);
          }
          this.tareas.marcarSincronizada(tarea.id, guardada.id, tarea.actualizada);
          resultado.subidas++;
        } catch (error) {
          if (error instanceof ErrorApi && error.reintentable) throw error;
          resultado.fallidas++;
        }
      }

      // 3. Descarga las tareas nuevas o más recientes del servidor.
      const remotas = await this.api.listar(usuario.id);
      const eliminadas = new Set(this.tareas.eliminacionesPendientes());
      const paraAplicar = remotas
        .filter(remota => !eliminadas.has(remota.id))
        .filter(remota => {
          const local = this.tareas.obtenerPorRemotoId(remota.id);
          if (!local) return true;
          // Solo se reemplaza si no hay cambios locales pendientes y el servidor tiene una versión más nueva.
          return local.sincronizada && Date.parse(remota.actualizada) > Date.parse(local.actualizada);
        })
        .map(aLocal);
      this.tareas.aplicarRemotas(paraAplicar);
      resultado.descargadas = paraAplicar.length;

      const ahora = new Date().toISOString();
      this.ultimaSincronizacion.set(ahora);
      this.estado.set(resultado.fallidas ? 'error' : 'sincronizado');
      this.mensaje.set(
        resultado.fallidas
          ? `${resultado.fallidas} tarea(s) no se pudieron enviar`
          : `Última revisión: ${this.describir(resultado).toLowerCase()}`,
      );
      if (resultado.subidas || resultado.descargadas || resultado.eliminadas || resultado.fallidas) {
        this.registrar(resultado.fallidas ? 'error' : 'ok', this.describir(resultado));
      }
    } catch (error) {
      resultado.fallidas++;
      this.estado.set('error');
      this.mensaje.set(mensajeDeError(error, 'No se pudo sincronizar'));
      this.registrar('error', this.mensaje());
    }
    return resultado;
  }

  describir(resultado: ResultadoSincronizacion): string {
    const partes = [];
    if (resultado.subidas) partes.push(`${resultado.subidas} enviada(s)`);
    if (resultado.descargadas) partes.push(`${resultado.descargadas} descargada(s)`);
    if (resultado.eliminadas) partes.push(`${resultado.eliminadas} eliminada(s)`);
    if (resultado.fallidas) partes.push(`${resultado.fallidas} con error`);
    return partes.length ? partes.join(', ') : 'Sin cambios';
  }

  registrar(tipo: EventoSincronizacion['tipo'], detalle: string): void {
    if (tipo === 'error') this.registroApp.advertencia('sync', detalle);
    else this.registroApp.info('sync', detalle);
    this.historial.update(lista => [{ fecha: new Date().toISOString(), tipo, detalle }, ...lista].slice(0, 8));
  }
}
