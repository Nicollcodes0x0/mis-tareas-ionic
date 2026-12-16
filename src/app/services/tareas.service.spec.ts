import { TestBed } from '@angular/core/testing';

import { PREFERENCIAS } from '../core/plugins';
import { crearAuthSimulado, crearPreferenciasEnMemoria, esperarCarga } from '../testing/simulados';

import { AuthService } from './auth.service';
import { TareasService } from './tareas.service';

describe('TareasService (almacenamiento local por usuario)', () => {
  const nueva = { titulo: '  Estudiar Ionic  ', descripcion: 'Capítulo 2', prioridad: 'alta' as const, categoria: 'estudio' as const };

  async function configurar(inicial: Record<string, unknown> = {}) {
    const preferencias = crearPreferenciasEnMemoria(inicial);
    const auth = crearAuthSimulado();
    TestBed.configureTestingModule({
      providers: [
        { provide: PREFERENCIAS, useValue: preferencias.plugin },
        { provide: AuthService, useValue: auth },
      ],
    });
    const servicio = TestBed.inject(TareasService);
    await esperarCarga(servicio);
    return { servicio, datos: preferencias.datos, auth };
  }

  it('guarda las tareas en el almacenamiento del dispositivo, separadas por usuario', async () => {
    const { servicio, datos } = await configurar();
    servicio.agregar(nueva);
    await servicio.esperarGuardado();
    const guardado = datos.get('tareas_usuario-1') ?? '';
    // Se guarda cifrado: el título no aparece en el almacenamiento.
    expect(guardado.startsWith('enc:v1:')).toBe(true);
    expect(guardado).not.toContain('Estudiar');
    expect(servicio.tareas()[0].titulo).toBe('Estudiar Ionic');
  });

  it('una tarea nueva queda pendiente de sincronizar', async () => {
    const { servicio } = await configurar();
    const tarea = servicio.agregar(nueva);
    expect(tarea.sincronizada).toBe(false);
    expect(servicio.porSincronizar()).toBe(1);
  });

  it('genera identificadores únicos aunque se creen varias tareas a la vez', async () => {
    const { servicio } = await configurar();
    const tareas = servicio.agregarVarias([nueva, nueva, nueva]);
    expect(new Set(tareas.map(t => t.id)).size).toBe(3);
  });

  it('cada persona ve solo sus tareas', async () => {
    const { servicio, auth } = await configurar({ 'tareas_usuario-2': [{ id: 1, titulo: 'De otra persona' }] });
    servicio.agregar(nueva);
    auth.establecer({ id: 'usuario-2', nombre: 'Otra', correo: 'otra@correo.cl', verificado: true });
    await esperarCarga(servicio);
    expect(servicio.tareas().map(t => t.titulo)).toEqual(['De otra persona']);
  });

  it('al eliminar una tarea sincronizada, la deja en cola para borrarla del servidor', async () => {
    const { servicio } = await configurar();
    const tarea = servicio.agregar(nueva);
    servicio.marcarSincronizada(tarea.id, 'remota-1', tarea.actualizada);
    servicio.eliminar(tarea.id);
    expect(servicio.eliminacionesPendientes()).toEqual(['remota-1']);
  });

  it('si la tarea cambió durante la sincronización, sigue pendiente', async () => {
    const { servicio } = await configurar();
    const tarea = servicio.agregar(nueva);
    await new Promise(r => setTimeout(r, 2));
    servicio.editar(tarea.id, { titulo: 'Cambio local' });
    servicio.marcarSincronizada(tarea.id, 'remota-1', tarea.actualizada);
    expect(servicio.obtenerPorId(tarea.id)?.sincronizada).toBe(false);
    expect(servicio.obtenerPorId(tarea.id)?.remotoId).toBe('remota-1');
  });

  it('agrega la dirección a la ubicación registrada', async () => {
    const { servicio } = await configurar();
    const ubicacion = { latitud: -33.4, longitud: -70.6, precision: 10, fecha: '2026-11-20T10:00:00Z', direccion: null };
    const tarea = servicio.agregar({ ...nueva, ubicacion });
    servicio.establecerDireccion(tarea.id, 'Catedral 1001, Santiago');
    expect(servicio.obtenerPorId(tarea.id)?.ubicacion?.direccion).toBe('Catedral 1001, Santiago');
  });

  it('recupera las tareas de la versión anterior (localStorage) una sola vez', async () => {
    localStorage.setItem('todo-list-tareas', JSON.stringify([{ id: 5, titulo: 'Tarea antigua', completada: false }]));
    const { servicio } = await configurar();
    expect(servicio.tareas().map(t => t.titulo)).toEqual(['Tarea antigua']);
    expect(servicio.tareasRecuperadas()).toBe(1);
    expect(localStorage.getItem('todo-list-tareas')).toBeNull();
  });
});
