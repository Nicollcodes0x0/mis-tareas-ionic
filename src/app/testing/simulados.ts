/* eslint-disable @typescript-eslint/explicit-module-boundary-types -- los simulados devuelven tipos inferidos a propósito */
/**
 * Versiones simuladas de los plugins de Capacitor y de otros servicios,
 * para probar la lógica sin un dispositivo real.
 */
import { computed, signal } from '@angular/core';
import type { CameraPlugin } from '@capacitor/camera';
import type { GeolocationPlugin, Position } from '@capacitor/geolocation';
import type { PreferencesPlugin } from '@capacitor/preferences';
import { vi } from 'vitest';

import type { ProveedorAuth, UsuarioAutenticado } from '../core/firebase';
import type { UsuarioPublico } from '../services/auth.service';

/** Imagen JPEG mínima en formato data URL. */
export const IMAGEN_VALIDA = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJ';

/** Coordenadas de prueba: Plaza de Armas de Santiago. */
export const POSICION_SANTIAGO: Position = {
  timestamp: Date.parse('2026-11-20T15:30:00.000Z'),
  coords: {
    latitude: -33.4372109,
    longitude: -70.6506023,
    accuracy: 12.4,
    altitude: null,
    altitudeAccuracy: null,
    speed: null,
    heading: null,
    magneticHeading: null,
    trueHeading: null,
    headingAccuracy: null,
    course: null,
  },
};

export function crearPreferenciasEnMemoria(inicial: Record<string, unknown> = {}) {
  const datos = new Map<string, string>(Object.entries(inicial).map(([k, v]) => [k, JSON.stringify(v)]));
  const plugin = {
    get: vi.fn(async ({ key }: { key: string }) => ({ value: datos.get(key) ?? null })),
    set: vi.fn(async ({ key, value }: { key: string; value: string }) => {
      datos.set(key, value);
    }),
    remove: vi.fn(async ({ key }: { key: string }) => {
      datos.delete(key);
    }),
    clear: vi.fn(async () => datos.clear()),
    keys: vi.fn(async () => ({ keys: [...datos.keys()] })),
  };
  return { plugin: plugin as unknown as PreferencesPlugin, datos };
}

export function crearCamaraSimulada(permiso: string = 'granted') {
  const plugin = {
    checkPermissions: vi.fn(async () => ({ camera: permiso, photos: permiso })),
    requestPermissions: vi.fn(async () => ({ camera: 'granted', photos: 'granted' })),
    takePhoto: vi.fn(async () => ({ type: 0, saved: false, webPath: 'blob:foto-de-prueba' })),
    chooseFromGallery: vi.fn(async () => ({ results: [{ type: 0, saved: false, webPath: 'blob:galeria' }] })),
  };
  return plugin as typeof plugin & CameraPlugin;
}

export function crearGpsSimulado(permiso: string = 'granted', posicion: Position = POSICION_SANTIAGO) {
  const plugin = {
    checkPermissions: vi.fn(async () => ({ location: permiso, coarseLocation: permiso })),
    requestPermissions: vi.fn(async () => ({ location: 'granted', coarseLocation: 'granted' })),
    getCurrentPosition: vi.fn(async () => posicion),
  };
  return plugin as typeof plugin & GeolocationPlugin;
}

/** AlertController simulado que responde automáticamente con el rol indicado. */
export function crearAlertasSimuladas(rol: 'confirm' | 'cancel' = 'confirm') {
  const creadas: { header?: string; message?: string }[] = [];
  const controlador = {
    create: vi.fn(async (opciones: { header?: string; message?: string }) => {
      creadas.push(opciones);
      return {
        present: vi.fn(async () => undefined),
        onDidDismiss: vi.fn(async () => ({ role: rol })),
      };
    }),
  };
  return { controlador, creadas };
}

/** AuthService simulado con una persona que ya inició sesión. */
export function crearAuthSimulado(
  usuario: UsuarioPublico | null = { id: 'usuario-1', nombre: 'Nicoll', correo: 'nicoll@correo.cl', verificado: true },
) {
  const actual = signal(usuario);
  return {
    usuario: actual.asReadonly(),
    autenticado: computed(() => actual() !== null),
    verificado: computed(() => actual()?.verificado ?? false),
    sesionExpirada: signal(false),
    usaEmulador: true,
    listo: Promise.resolve(),
    obtenerToken: vi.fn(async () => (actual() ? 'token-de-prueba' : null)),
    cerrarSesion: vi.fn(async () => actual.set(null)),
    reenviarVerificacion: vi.fn(async () => undefined),
    actualizarVerificacion: vi.fn(async () => actual()?.verificado ?? false),
    establecer: (u: UsuarioPublico | null) => actual.set(u),
  };
}

/**
 * Proveedor de Firebase Authentication simulado: guarda las cuentas en memoria
 * y responde con los mismos códigos de error que Firebase.
 */
export function crearProveedorAuthSimulado() {
  const cuentas = new Map<string, { uid: string; contrasena: string; nombre: string | null; verificado: boolean }>();
  const oyentes = new Set<(u: UsuarioAutenticado | null) => void>();
  let actual: UsuarioAutenticado | null = null;
  let siguiente = 1;
  const emitir = (u: UsuarioAutenticado | null) => {
    actual = u;
    oyentes.forEach(o => o(u));
  };
  const errorFirebase = (code: string) => Object.assign(new Error(code), { code });

  const proveedor = {
    usaEmulador: true,
    observar: vi.fn((alCambiar: (u: UsuarioAutenticado | null) => void) => {
      oyentes.add(alCambiar);
      queueMicrotask(() => alCambiar(actual));
      return () => oyentes.delete(alCambiar);
    }),
    registrar: vi.fn(async (correo: string, contrasena: string, nombre: string) => {
      if (cuentas.has(correo)) throw errorFirebase('auth/email-already-in-use');
      const cuenta = { uid: `uid-${siguiente++}`, contrasena, nombre, verificado: false };
      cuentas.set(correo, cuenta);
      const usuario = { uid: cuenta.uid, correo, nombre, verificado: false };
      emitir(usuario);
      return usuario;
    }),
    ingresar: vi.fn(async (correo: string, contrasena: string) => {
      const cuenta = cuentas.get(correo);
      if (!cuenta || cuenta.contrasena !== contrasena) throw errorFirebase('auth/invalid-credential');
      const usuario = { uid: cuenta.uid, correo, nombre: cuenta.nombre, verificado: cuenta.verificado };
      emitir(usuario);
      return usuario;
    }),
    salir: vi.fn(async () => emitir(null)),
    enviarVerificacion: vi.fn(async () => undefined),
    restablecerContrasena: vi.fn(async (correo: string) => {
      if (!cuentas.has(correo)) throw errorFirebase('auth/user-not-found');
    }),
    recargar: vi.fn(async () => {
      if (!actual) return null;
      const cuenta = cuentas.get(actual.correo)!;
      actual = { ...actual, verificado: cuenta.verificado };
      return actual;
    }),
    obtenerToken: vi.fn(async () => (actual ? `token-${actual.uid}` : null)),
  };
  return {
    proveedor: proveedor as typeof proveedor & ProveedorAuth,
    cuentas,
    /** Simula que la persona abrió el enlace de verificación de su correo. */
    verificarCorreo: (correo: string) => {
      const cuenta = cuentas.get(correo);
      if (cuenta) cuenta.verificado = true;
    },
  };
}

/** Espera a que las tareas de la persona terminen de cargarse desde el almacenamiento. */
export async function esperarCarga(servicio: { cargadas: () => boolean }): Promise<void> {
  const { TestBed } = await import('@angular/core/testing');
  await vi.waitFor(() => {
    TestBed.tick();
    if (!servicio.cargadas()) throw new Error('Aún cargando');
  });
}
