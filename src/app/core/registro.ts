import { Injectable, signal } from '@angular/core';

import { environment } from '../../environments/environment';

export type NivelRegistro = 'depuracion' | 'info' | 'advertencia' | 'error';

export interface EntradaRegistro {
  id: number;
  fecha: string;
  nivel: NivelRegistro;
  /** Parte de la app que generó el mensaje: auth, gps, camara, sync, http... */
  origen: string;
  mensaje: string;
  detalle?: string;
}

/** Cantidad máxima de entradas que se conservan en memoria. */
export const MAXIMO_ENTRADAS = 200;

/** Prefijo de cada línea en la consola: permite filtrarlas en Logcat o en Chrome DevTools. */
export const PREFIJO_CONSOLA = '[MisTareas]';

/**
 * Oculta datos sensibles antes de registrarlos: tokens, correos e imágenes en base64.
 * Así el registro se puede copiar y compartir para depurar sin exponer información de la persona.
 */
export function ocultarDatosSensibles(texto: string): string {
  return texto
    .replace(/Bearer\s+[A-Za-z0-9._-]+/g, 'Bearer ***')
    .replace(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, '***token***')
    .replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, 'data:image/***')
    .replace(/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, '$1***@$2')
    .replace(/("?(contrasena|password|clave|key|token)"?\s*[:=]\s*)"?[^",\s}]+"?/gi, '$1"***"');
}

function aTexto(valor: unknown): string | undefined {
  if (valor === undefined || valor === null) return undefined;
  if (valor instanceof Error) return valor.stack ?? `${valor.name}: ${valor.message}`;
  if (typeof valor === 'string') return valor;
  try {
    return JSON.stringify(valor);
  } catch {
    return String(valor);
  }
}

/**
 * Registro de eventos de la app (logger), usado para depurar en el emulador.
 * Cada evento se guarda en memoria (se ve en la página Diagnóstico) y se escribe en la consola
 * con el prefijo [MisTareas], que aparece en Logcat de Android Studio y en chrome://inspect.
 */
@Injectable({
  providedIn: 'root',
})
export class RegistroService {
  private readonly _entradas = signal<EntradaRegistro[]>([]);
  readonly entradas = this._entradas.asReadonly();
  private siguienteId = 1;

  depuracion(origen: string, mensaje: string, detalle?: unknown): void {
    this.registrar('depuracion', origen, mensaje, detalle);
  }

  info(origen: string, mensaje: string, detalle?: unknown): void {
    this.registrar('info', origen, mensaje, detalle);
  }

  advertencia(origen: string, mensaje: string, detalle?: unknown): void {
    this.registrar('advertencia', origen, mensaje, detalle);
  }

  error(origen: string, mensaje: string, detalle?: unknown): void {
    this.registrar('error', origen, mensaje, detalle);
  }

  registrar(nivel: NivelRegistro, origen: string, mensaje: string, detalle?: unknown): EntradaRegistro {
    const textoDetalle = aTexto(detalle);
    const entrada: EntradaRegistro = {
      id: this.siguienteId++,
      fecha: new Date().toISOString(),
      nivel,
      origen,
      mensaje: ocultarDatosSensibles(mensaje),
      ...(textoDetalle ? { detalle: ocultarDatosSensibles(textoDetalle).slice(0, 2000) } : {}),
    };
    this._entradas.update(lista => [entrada, ...lista].slice(0, MAXIMO_ENTRADAS));
    this.escribirEnConsola(entrada);
    return entrada;
  }

  limpiar(): void {
    this._entradas.set([]);
  }

  /** Texto plano con todas las entradas, de la más antigua a la más reciente. */
  exportar(): string {
    return [...this._entradas()]
      .reverse()
      .map(e => `${e.fecha} ${e.nivel.toUpperCase().padEnd(11)} [${e.origen}] ${e.mensaje}${e.detalle ? `\n    ${e.detalle}` : ''}`)
      .join('\n');
  }

  private escribirEnConsola(entrada: EntradaRegistro): void {
    if (entrada.nivel === 'depuracion' && environment.production) return;
    const linea = `${PREFIJO_CONSOLA}[${entrada.origen}] ${entrada.mensaje}`;
    const metodo =
      entrada.nivel === 'error' ? console.error : entrada.nivel === 'advertencia' ? console.warn : console.info;
    if (entrada.detalle) metodo(linea, entrada.detalle);
    else metodo(linea);
  }
}
