import { HttpContextToken, HttpErrorResponse, HttpResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import {
  type MonoTypeOperatorFunction, TimeoutError, catchError, from, retry, switchMap, tap, throwError, timeout, timer,
} from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';

import { ErrorApi } from './errores';
import { RegistroService } from './registro';
import { RendimientoService } from './rendimiento';

/** Tiempo máximo de espera (ms) de una petición. Se puede ajustar por petición con HttpContext. */
export const TIEMPO_ESPERA = new HttpContextToken<number>(() => 10_000);

const HOSTS_LOCALES = /^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/;

/**
 * Solo se permiten conexiones cifradas (HTTPS). La excepción es la red local,
 * donde corre el servidor de sincronización durante el desarrollo.
 */
export function esUrlSegura(url: string): boolean {
  try {
    const destino = new URL(url, 'http://localhost');
    return destino.protocol === 'https:' || (destino.protocol === 'http:' && HOSTS_LOCALES.test(destino.hostname));
  } catch {
    return false;
  }
}

/** Convierte cualquier error HTTP en un ErrorApi con un mensaje comprensible. */
export function convertirError(error: unknown): ErrorApi {
  if (error instanceof ErrorApi) return error;
  if (error instanceof TimeoutError) return new ErrorApi('El servidor tardó demasiado en responder', 408);
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return new ErrorApi('No se pudo conectar con el servidor. Revisa tu conexión', 0);
    if (error.status === 404) return new ErrorApi('No se encontró la información solicitada', 404);
    if (error.status === 429) return new ErrorApi('Demasiadas solicitudes. Intenta en unos segundos', 429);
    if (error.status < 500) return new ErrorApi('El servidor rechazó la solicitud', error.status);
    return new ErrorApi('El servidor tuvo un problema. Intenta más tarde', error.status);
  }
  return new ErrorApi('Ocurrió un error de comunicación', 0);
}

/**
 * Interceptor HTTP: bloquea conexiones inseguras, pide respuestas JSON,
 * aplica un tiempo máximo de espera y unifica el manejo de errores.
 */
export const apiInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  if (!esUrlSegura(peticion.url)) {
    return throwError(() => new ErrorApi('Se bloqueó una conexión no segura (se requiere HTTPS)', -1));
  }
  const conCabecera = peticion.headers.has('Accept')
    ? peticion
    : peticion.clone({ setHeaders: { Accept: 'application/json' } });

  return siguiente(conCabecera).pipe(
    timeout(peticion.context.get(TIEMPO_ESPERA)),
    catchError(error => throwError(() => convertirError(error))),
  );
};

/**
 * Reintenta una petición fallida con espera exponencial (400 ms, 800 ms...),
 * solo cuando el error es temporal: sin conexión, tiempo agotado o error del servidor.
 */
export function reintentar<T>(intentos = 2, esperaBase = 400): MonoTypeOperatorFunction<T> {
  return retry({
    count: intentos,
    delay: (error, intento) =>
      error instanceof ErrorApi && error.reintentable
        ? timer(esperaBase * 2 ** (intento - 1))
        : throwError(() => error),
  });
}

/** Dirección sin parámetros: así el registro no guarda coordenadas ni otros datos de la consulta. */
export function resumirUrl(url: string): string {
  try {
    const destino = new URL(url, 'http://localhost');
    return `${destino.origin}${destino.pathname}`;
  } catch {
    return url.split('?')[0];
  }
}

/**
 * Interceptor de diagnóstico: mide cuánto tarda cada petición y la anota en el registro.
 * Permite ver en el emulador qué API responde lento o con error, sin abrir las herramientas de red.
 */
export const diagnosticoInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const registro = inject(RegistroService);
  const rendimiento = inject(RendimientoService);
  const inicio = performance.now();
  const url = resumirUrl(peticion.url);

  const terminar = (estado: number, error?: unknown) => {
    const duracion = Math.round(performance.now() - inicio);
    rendimiento.registrarPeticion({ metodo: peticion.method, url, estado, duracion, fecha: new Date().toISOString() });
    const texto = `${peticion.method} ${url} → ${estado} (${duracion} ms)`;
    if (error) registro.advertencia('http', texto, error instanceof Error ? error.message : undefined);
    else registro.depuracion('http', texto);
  };

  return siguiente(peticion).pipe(
    tap({
      next: evento => {
        if (evento instanceof HttpResponse) terminar(evento.status);
      },
      error: error => terminar(error instanceof ErrorApi ? error.estado : (error?.status ?? 0), error),
    }),
  );
};

/**
 * Agrega el token de Firebase (Authorization: Bearer) a las peticiones al servidor de sincronización,
 * para que el servidor pueda verificar quién envía las tareas. Nunca se envía a APIs de terceros.
 */
export const tokenInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  if (!peticion.url.startsWith(environment.api.sincronizacion) || peticion.headers.has('Authorization')) {
    return siguiente(peticion);
  }
  const auth = inject(AuthService);
  return from(auth.obtenerToken()).pipe(
    switchMap(token =>
      siguiente(token ? peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : peticion),
    ),
  );
};
