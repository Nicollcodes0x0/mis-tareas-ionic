import { Injectable, inject, signal } from '@angular/core';
import { AlertController } from '@ionic/angular';

import { PermisoCanceladoError, PermisoDenegadoError } from '../core/errores';
import { CAMARA, GEOLOCALIZACION } from '../core/plugins';

import { AlmacenamientoService } from './almacenamiento.service';

export type TipoPermiso = 'camara' | 'ubicacion';

/**
 * concedido: la app puede usar el periférico.
 * denegado: la persona lo rechazó; solo puede activarlo desde los ajustes.
 * preguntar: aún no se ha decidido; el sistema mostrará la solicitud.
 * no-disponible: el dispositivo o navegador no tiene ese periférico.
 */
export type EstadoPermiso = 'concedido' | 'denegado' | 'preguntar' | 'no-disponible';

interface InfoPermiso {
  nombre: string;
  explicacion: string;
  comoActivar: string;
}

export const INFO_PERMISOS: Record<TipoPermiso, InfoPermiso> = {
  camara: {
    nombre: 'Cámara',
    explicacion:
      'Mis Tareas usa la cámara solo cuando tú presionas "Tomar foto", para adjuntar una imagen a la tarea. ' +
      'La foto se guarda únicamente en tu dispositivo y no se envía al servidor.',
    comoActivar:
      'Abre los Ajustes del teléfono, entra a Aplicaciones, elige Mis Tareas y activa el permiso de Cámara. ' +
      'En el navegador, toca el ícono del candado junto a la dirección y permite la cámara.',
  },
  ubicacion: {
    nombre: 'Ubicación',
    explicacion:
      'Mis Tareas registra tu ubicación solo en el momento de crear una tarea, para recordarte dónde la anotaste. ' +
      'No se sigue tu ubicación en segundo plano y puedes desactivarlo en el formulario.',
    comoActivar:
      'Abre los Ajustes del teléfono, entra a Aplicaciones, elige Mis Tareas y activa el permiso de Ubicación. ' +
      'En el navegador, toca el ícono del candado junto a la dirección y permite la ubicación.',
  },
};

const claveExplicacion = (tipo: TipoPermiso) => `permiso-explicado-${tipo}`;

/** Traduce el estado que entrega Capacitor al estado propio de la app. */
export function traducirEstado(estado: string | undefined): EstadoPermiso {
  switch (estado) {
    case 'granted':
    case 'limited':
      return 'concedido';
    case 'denied':
      return 'denegado';
    case 'prompt':
    case 'prompt-with-rationale':
      return 'preguntar';
    default:
      return 'no-disponible';
  }
}

/**
 * Gestiona los permisos de cámara y ubicación siguiendo las buenas prácticas:
 * se piden solo cuando se necesitan, se explica antes para qué se usan,
 * y si se niegan, la app sigue funcionando y explica cómo activarlos.
 */
@Injectable({
  providedIn: 'root',
})
export class PermisosService {
  private readonly camara = inject(CAMARA);
  private readonly geolocalizacion = inject(GEOLOCALIZACION);
  private readonly almacen = inject(AlmacenamientoService);
  private readonly alertas = inject(AlertController);

  /** Último estado conocido de cada permiso, para mostrarlo en pantalla. */
  readonly estados = signal<Record<TipoPermiso, EstadoPermiso>>({ camara: 'preguntar', ubicacion: 'preguntar' });

  async consultar(tipo: TipoPermiso): Promise<EstadoPermiso> {
    let estado: EstadoPermiso;
    try {
      if (tipo === 'camara') {
        estado = traducirEstado((await this.camara.checkPermissions()).camera);
      } else {
        estado = traducirEstado((await this.geolocalizacion.checkPermissions()).location);
      }
    } catch (error) {
      // Algunos navegadores no permiten consultar el permiso: el navegador preguntará al usarlo.
      estado = esNoDisponible(error) && tipo === 'ubicacion' && !('geolocation' in navigator) ? 'no-disponible' : 'preguntar';
    }
    this.estados.update(actual => ({ ...actual, [tipo]: estado }));
    return estado;
  }

  async refrescar(): Promise<void> {
    await Promise.all([this.consultar('camara'), this.consultar('ubicacion')]);
  }

  /** Solicita el permiso al sistema operativo. */
  async solicitar(tipo: TipoPermiso): Promise<EstadoPermiso> {
    let estado: EstadoPermiso;
    try {
      if (tipo === 'camara') {
        estado = traducirEstado((await this.camara.requestPermissions({ permissions: ['camera'] })).camera);
      } else {
        estado = traducirEstado((await this.geolocalizacion.requestPermissions({ permissions: ['location'] })).location);
      }
    } catch {
      // En el navegador no existe una solicitud previa: el permiso se pide al usar el periférico.
      estado = 'preguntar';
    }
    this.estados.update(actual => ({ ...actual, [tipo]: estado }));
    return estado;
  }

  /**
   * Se asegura de contar con el permiso antes de usar el periférico.
   * Lanza PermisoDenegadoError o PermisoCanceladoError si no se puede continuar.
   */
  async asegurar(tipo: TipoPermiso): Promise<void> {
    const estado = await this.consultar(tipo);
    if (estado === 'concedido') return;

    if (estado === 'denegado') {
      await this.mostrarComoActivar(tipo);
      throw new PermisoDenegadoError(`El permiso de ${INFO_PERMISOS[tipo].nombre.toLowerCase()} está desactivado`);
    }
    if (estado === 'no-disponible') {
      throw new PermisoDenegadoError(`Este dispositivo no tiene ${INFO_PERMISOS[tipo].nombre.toLowerCase()} disponible`);
    }

    // Estado "preguntar": la primera vez se explica para qué se usa antes de que aparezca la solicitud del sistema.
    if (!(await this.almacen.leer<boolean>(claveExplicacion(tipo), false))) {
      const acepto = await this.explicar(tipo);
      if (!acepto) throw new PermisoCanceladoError('Puedes activarlo cuando quieras');
      await this.almacen.guardar(claveExplicacion(tipo), true);
    }

    const resultado = await this.solicitar(tipo);
    if (resultado === 'denegado') {
      await this.mostrarComoActivar(tipo);
      throw new PermisoDenegadoError(`No se concedió el permiso de ${INFO_PERMISOS[tipo].nombre.toLowerCase()}`);
    }
  }

  /** Registra que el uso real del periférico fue rechazado (por ejemplo, en el navegador). */
  marcarDenegado(tipo: TipoPermiso): void {
    this.estados.update(actual => ({ ...actual, [tipo]: 'denegado' }));
  }

  async mostrarComoActivar(tipo: TipoPermiso): Promise<void> {
    const info = INFO_PERMISOS[tipo];
    const alerta = await this.alertas.create({
      header: `Permiso de ${info.nombre.toLowerCase()} desactivado`,
      message: info.comoActivar,
      cssClass: 'alerta-pastel',
      buttons: [{ text: 'Entendido', role: 'cancel' }],
    });
    await alerta.present();
    await alerta.onDidDismiss();
  }

  private async explicar(tipo: TipoPermiso): Promise<boolean> {
    const info = INFO_PERMISOS[tipo];
    const alerta = await this.alertas.create({
      header: `¿Permitir el uso de ${info.nombre.toLowerCase()}?`,
      message: info.explicacion,
      cssClass: 'alerta-pastel',
      backdropDismiss: false,
      buttons: [
        { text: 'Ahora no', role: 'cancel' },
        { text: 'Continuar', role: 'confirm' },
      ],
    });
    await alerta.present();
    const { role } = await alerta.onDidDismiss();
    return role === 'confirm';
  }
}

function esNoDisponible(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as { code?: string }).code === 'UNAVAILABLE';
}
