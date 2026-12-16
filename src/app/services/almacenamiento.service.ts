import { Injectable, inject } from '@angular/core';

import { CifradoService, ErrorCifrado } from '../core/cifrado';
import { PREFERENCIAS } from '../core/plugins';
import { RegistroService } from '../core/registro';

/**
 * Almacenamiento local con el plugin Preferences de Capacitor.
 * En el celular guarda los datos en el almacenamiento nativo del dispositivo
 * (SharedPreferences en Android, UserDefaults en iOS), por lo que funcionan sin internet.
 *
 * Los datos de cada persona (tareas, fotos, ubicaciones, mascota) se guardan cifrados
 * con leerSeguro y guardarSeguro: SharedPreferences es un archivo XML de texto, y sin cifrado
 * cualquiera con acceso al dispositivo podría leerlo.
 */
@Injectable({
  providedIn: 'root',
})
export class AlmacenamientoService {
  private readonly preferencias = inject(PREFERENCIAS);
  private readonly cifrado = inject(CifradoService);
  private readonly registro = inject(RegistroService);

  async leer<T>(clave: string, porDefecto: T): Promise<T> {
    try {
      const { value } = await this.preferencias.get({ key: clave });
      return value ? (JSON.parse(value) as T) : porDefecto;
    } catch {
      return porDefecto;
    }
  }

  async guardar<T>(clave: string, valor: T): Promise<void> {
    await this.preferencias.set({ key: clave, value: JSON.stringify(valor) });
  }

  async eliminar(clave: string): Promise<void> {
    await this.preferencias.remove({ key: clave });
  }

  /** Lee un dato cifrado con la clave de la persona indicada. */
  async leerSeguro<T>(clave: string, porDefecto: T, idClave: string): Promise<T> {
    let valor: string | null;
    try {
      valor = (await this.preferencias.get({ key: clave })).value;
    } catch {
      return porDefecto;
    }
    if (!valor) return porDefecto;

    if (!this.cifrado.esCifrado(valor)) {
      // Dato guardado por la versión anterior, sin cifrar: se lee y se vuelve a guardar cifrado.
      try {
        const datos = JSON.parse(valor) as T;
        await this.guardarSeguro(clave, datos, idClave);
        this.registro.info('cifrado', `Se cifraron los datos guardados sin cifrar de "${clave}"`);
        return datos;
      } catch {
        return porDefecto;
      }
    }

    try {
      return JSON.parse(await this.cifrado.descifrar(valor, idClave, clave)) as T;
    } catch (error) {
      if (error instanceof ErrorCifrado) {
        this.registro.error('cifrado', `No se pudo descifrar "${clave}". Los datos fueron modificados o la clave no corresponde`);
      }
      return porDefecto;
    }
  }

  async guardarSeguro<T>(clave: string, valor: T, idClave: string): Promise<void> {
    const sobre = await this.cifrado.cifrar(JSON.stringify(valor), idClave, clave);
    await this.preferencias.set({ key: clave, value: sobre });
  }

  /** Lee el texto guardado tal cual, sin interpretarlo (para migrar datos entre claves). */
  async leerTexto(clave: string): Promise<string | null> {
    try {
      return (await this.preferencias.get({ key: clave })).value;
    } catch {
      return null;
    }
  }

  async guardarTexto(clave: string, valor: string): Promise<void> {
    await this.preferencias.set({ key: clave, value: valor });
  }

  /** Lee datos guardados por la versión anterior de la app (localStorage). */
  leerHeredado<T>(clave: string): T | null {
    try {
      const valor = localStorage.getItem(clave);
      return valor ? (JSON.parse(valor) as T) : null;
    } catch {
      return null;
    }
  }

  eliminarHeredado(clave: string): void {
    try {
      localStorage.removeItem(clave);
    } catch {
      // Sin acceso al almacenamiento del navegador: no hay nada que limpiar.
    }
  }
}
