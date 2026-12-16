import { Injectable, InjectionToken, inject } from '@angular/core';

import { ErrorApp } from './errores';

/** Los datos no se pudieron descifrar: la clave no corresponde o el contenido fue alterado. */
export class ErrorCifrado extends ErrorApp {}

/** Lugar donde se guardan las claves de cifrado de cada persona. */
export interface AlmacenClaves {
  obtener(id: string): Promise<CryptoKey | null>;
  guardar(id: string, clave: CryptoKey): Promise<void>;
  eliminar(id: string): Promise<void>;
}

const BASE_DATOS = 'mis-tareas-seguridad';
const TABLA = 'claves';

function abrirBaseDatos(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const solicitud = indexedDB.open(BASE_DATOS, 1);
    solicitud.onupgradeneeded = () => solicitud.result.createObjectStore(TABLA);
    solicitud.onsuccess = () => resolver(solicitud.result);
    solicitud.onerror = () => rechazar(solicitud.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, accion: (tabla: IDBObjectStore) => IDBRequest): Promise<T> {
  const base = await abrirBaseDatos();
  try {
    return await new Promise<T>((resolver, rechazar) => {
      const solicitud = accion(base.transaction(TABLA, modo).objectStore(TABLA));
      solicitud.onsuccess = () => resolver(solicitud.result as T);
      solicitud.onerror = () => rechazar(solicitud.error);
    });
  } finally {
    base.close();
  }
}

/**
 * Las claves se guardan en IndexedDB como CryptoKey "no extraíble":
 * el código de la app puede usarlas para cifrar y descifrar, pero no puede leer su valor,
 * por lo que un script inyectado tampoco podría copiarlas.
 */
export function crearAlmacenClavesIndexedDb(): AlmacenClaves {
  return {
    obtener: async id => (await operar<CryptoKey | undefined>('readonly', t => t.get(id))) ?? null,
    guardar: async (id, clave) => {
      await operar('readwrite', t => t.put(clave, id));
    },
    eliminar: async id => {
      await operar('readwrite', t => t.delete(id));
    },
  };
}

/** Versión en memoria, para las pruebas automatizadas. */
export function crearAlmacenClavesEnMemoria(): AlmacenClaves & { claves: Map<string, CryptoKey> } {
  const claves = new Map<string, CryptoKey>();
  return {
    claves,
    obtener: async id => claves.get(id) ?? null,
    guardar: async (id, clave) => {
      claves.set(id, clave);
    },
    eliminar: async id => {
      claves.delete(id);
    },
  };
}

export const ALMACEN_CLAVES = new InjectionToken<AlmacenClaves>('Almacén de claves de cifrado', {
  providedIn: 'root',
  // Sin IndexedDB (por ejemplo, en las pruebas con jsdom) las claves se mantienen en memoria.
  factory: () => (typeof indexedDB === 'undefined' ? crearAlmacenClavesEnMemoria() : crearAlmacenClavesIndexedDb()),
});

/** Marca los valores cifrados. La versión permite cambiar el algoritmo en el futuro sin perder datos. */
export const PREFIJO_CIFRADO = 'enc:v1:';
const LARGO_IV = 12;

function aBase64(bytes: Uint8Array): string {
  let binario = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binario += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binario);
}

function desdeBase64(texto: string): Uint8Array<ArrayBuffer> {
  const binario = atob(texto);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/**
 * Cifrado de los datos guardados en el dispositivo con AES-GCM de 256 bits (Web Crypto API).
 * - Cada persona tiene su propia clave, generada al azar en el dispositivo.
 * - Cada valor usa un vector de inicialización (IV) nuevo de 12 bytes.
 * - El nombre del dato se usa como "datos adicionales autenticados": si alguien copia
 *   el contenido cifrado de un dato a otro, o lo modifica, el descifrado falla.
 */
@Injectable({
  providedIn: 'root',
})
export class CifradoService {
  private readonly almacen = inject(ALMACEN_CLAVES);
  private readonly cache = new Map<string, Promise<CryptoKey>>();
  private readonly codificador = new TextEncoder();
  private readonly decodificador = new TextDecoder();

  esCifrado(valor: string): boolean {
    return valor.startsWith(PREFIJO_CIFRADO);
  }

  async cifrar(texto: string, idClave: string, contexto: string): Promise<string> {
    const clave = await this.obtenerClave(idClave);
    const iv = crypto.getRandomValues(new Uint8Array(LARGO_IV));
    const cifrado = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: this.codificador.encode(contexto) },
      clave,
      this.codificador.encode(texto),
    );
    return `${PREFIJO_CIFRADO}${aBase64(iv)}:${aBase64(new Uint8Array(cifrado))}`;
  }

  async descifrar(sobre: string, idClave: string, contexto: string): Promise<string> {
    if (!this.esCifrado(sobre)) throw new ErrorCifrado('El dato no está cifrado');
    const [ivTexto, datosTexto] = sobre.slice(PREFIJO_CIFRADO.length).split(':');
    if (!ivTexto || !datosTexto) throw new ErrorCifrado('El dato cifrado está incompleto');
    try {
      const clave = await this.obtenerClave(idClave);
      const plano = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: desdeBase64(ivTexto), additionalData: this.codificador.encode(contexto) },
        clave,
        desdeBase64(datosTexto),
      );
      return this.decodificador.decode(plano);
    } catch {
      throw new ErrorCifrado('No se pudieron descifrar los datos: la clave no corresponde o fueron modificados');
    }
  }

  /** Borra la clave de una persona: sus datos cifrados quedan ilegibles para siempre. */
  async eliminarClave(idClave: string): Promise<void> {
    this.cache.delete(idClave);
    await this.almacen.eliminar(idClave);
  }

  private obtenerClave(idClave: string): Promise<CryptoKey> {
    let clave = this.cache.get(idClave);
    if (!clave) {
      clave = this.cargarOCrear(idClave);
      clave.catch(() => this.cache.delete(idClave));
      this.cache.set(idClave, clave);
    }
    return clave;
  }

  private async cargarOCrear(idClave: string): Promise<CryptoKey> {
    const existente = await this.almacen.obtener(idClave);
    if (existente) return existente;
    const nueva = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await this.almacen.guardar(idClave, nueva);
    return nueva;
  }
}
