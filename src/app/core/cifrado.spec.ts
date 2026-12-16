import { TestBed } from '@angular/core/testing';

import { AlmacenamientoService } from '../services/almacenamiento.service';
import { crearPreferenciasEnMemoria } from '../testing/simulados';

import { ALMACEN_CLAVES, CifradoService, ErrorCifrado, PREFIJO_CIFRADO, crearAlmacenClavesEnMemoria } from './cifrado';
import { PREFERENCIAS } from './plugins';
import { RegistroService } from './registro';

describe('Cifrado de datos en el dispositivo (AES-GCM 256)', () => {
  function configurar(inicial: Record<string, unknown> = {}) {
    const claves = crearAlmacenClavesEnMemoria();
    const preferencias = crearPreferenciasEnMemoria(inicial);
    TestBed.configureTestingModule({
      providers: [
        { provide: ALMACEN_CLAVES, useValue: claves },
        { provide: PREFERENCIAS, useValue: preferencias.plugin },
      ],
    });
    return {
      cifrado: TestBed.inject(CifradoService),
      almacen: TestBed.inject(AlmacenamientoService),
      registro: TestBed.inject(RegistroService),
      claves,
      datos: preferencias.datos,
    };
  }

  it('cifra y descifra un texto, sin dejar el contenido legible', async () => {
    const { cifrado } = configurar();
    const sobre = await cifrado.cifrar('Pagar la cuenta de la luz', 'u1', 'tareas_u1');
    expect(sobre.startsWith(PREFIJO_CIFRADO)).toBe(true);
    expect(sobre).not.toContain('Pagar');
    await expect(cifrado.descifrar(sobre, 'u1', 'tareas_u1')).resolves.toBe('Pagar la cuenta de la luz');
  });

  it('usa un vector de inicialización distinto cada vez: el mismo texto nunca se cifra igual', async () => {
    const { cifrado } = configurar();
    const resultados = new Set<string>();
    for (let i = 0; i < 50; i++) resultados.add(await cifrado.cifrar('mismo texto', 'u1', 'tareas_u1'));
    expect(resultados.size).toBe(50);
  });

  it('detecta si el contenido cifrado fue modificado', async () => {
    const { cifrado } = configurar();
    const sobre = await cifrado.cifrar('dato', 'u1', 'tareas_u1');
    const ultimo = sobre.at(-2) === 'A' ? 'B' : 'A';
    const alterado = sobre.slice(0, -2) + ultimo + sobre.slice(-1);
    await expect(cifrado.descifrar(alterado, 'u1', 'tareas_u1')).rejects.toBeInstanceOf(ErrorCifrado);
  });

  it('no permite copiar el dato cifrado de una clave a otra', async () => {
    const { cifrado } = configurar();
    const sobre = await cifrado.cifrar('dato', 'u1', 'tareas_u1');
    await expect(cifrado.descifrar(sobre, 'u1', 'mascota_u1')).rejects.toBeInstanceOf(ErrorCifrado);
  });

  it('otra persona no puede descifrar los datos con su propia clave', async () => {
    const { cifrado } = configurar();
    const sobre = await cifrado.cifrar('dato privado', 'u1', 'tareas');
    await expect(cifrado.descifrar(sobre, 'u2', 'tareas')).rejects.toBeInstanceOf(ErrorCifrado);
  });

  it('la clave es no extraíble: ni la propia app puede leer su valor', async () => {
    const { cifrado, claves } = configurar();
    await cifrado.cifrar('dato', 'u1', 'x');
    const clave = claves.claves.get('u1')!;
    expect(clave.extractable).toBe(false);
    expect(clave.algorithm).toMatchObject({ name: 'AES-GCM', length: 256 });
    await expect(crypto.subtle.exportKey('raw', clave)).rejects.toThrow();
  });

  it('cifra los datos sin cifrar de la versión anterior la primera vez que se leen', async () => {
    const { almacen, datos } = configurar({ tareas_u1: [{ id: 1, titulo: 'Antigua' }] });
    await expect(almacen.leerSeguro('tareas_u1', [], 'u1')).resolves.toEqual([{ id: 1, titulo: 'Antigua' }]);
    expect(datos.get('tareas_u1')?.startsWith(PREFIJO_CIFRADO)).toBe(true);
    await expect(almacen.leerSeguro('tareas_u1', [], 'u1')).resolves.toEqual([{ id: 1, titulo: 'Antigua' }]);
  });

  it('si los datos guardados fueron alterados, no los usa y lo anota en el registro', async () => {
    const { almacen, datos, registro } = configurar();
    await almacen.guardarSeguro('tareas_u1', [{ id: 1 }], 'u1');
    datos.set('tareas_u1', `${PREFIJO_CIFRADO}AAAAAAAAAAAAAAAA:ZmFsc28=`);
    await expect(almacen.leerSeguro('tareas_u1', [], 'u1')).resolves.toEqual([]);
    expect(registro.entradas()[0]).toMatchObject({ nivel: 'error', origen: 'cifrado' });
  });
});
