import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, type TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { apiInterceptor } from '../core/http';
import { PREFERENCIAS } from '../core/plugins';
import { crearAuthSimulado, crearPreferenciasEnMemoria, esperarCarga } from '../testing/simulados';

import { aRemota } from './api-tareas.service';
import { AuthService } from './auth.service';
import { SincronizacionService } from './sincronizacion.service';
import { TareasService } from './tareas.service';

describe('SincronizacionService (servicio web propio)', () => {
  const url = `${environment.api.sincronizacion}/tareas`;
  let sync: SincronizacionService;
  let tareas: TareasService;
  let servidor: HttpTestingController;

  const nueva = { titulo: 'Comprar pan', descripcion: 'Integral', prioridad: 'media' as const, categoria: 'hogar' as const };

  function remota(id: string, cambios: Record<string, unknown> = {}) {
    return {
      id,
      usuario: 'usuario-1',
      titulo: `Tarea ${id}`,
      descripcion: '',
      prioridad: 'baja',
      categoria: 'trabajo',
      completada: false,
      avatar: null,
      ubicacion: null,
      origen: 'local',
      idExterno: null,
      creada: '2026-11-20T10:00:00.000Z',
      actualizada: '2026-11-20T10:00:00.000Z',
      ...cambios,
    };
  }

  /** Espera la siguiente petición al servidor que cumpla la condición. */
  function esperar(metodo: string, ruta = url): Promise<TestRequest> {
    return vi.waitFor(() => servidor.expectOne(r => r.method === metodo && r.url === ruta));
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        // Se desactiva la sincronización automática para controlar cada paso de la prueba.
        { provide: PREFERENCIAS, useValue: crearPreferenciasEnMemoria({ 'sincronizacion-automatica': false }).plugin },
        { provide: AuthService, useValue: crearAuthSimulado() },
      ],
    });
    tareas = TestBed.inject(TareasService);
    sync = TestBed.inject(SincronizacionService);
    sync.automatica.set(false);
    servidor = TestBed.inject(HttpTestingController);
    await esperarCarga(tareas);
  });

  afterEach(() => servidor.verify());

  it('envía una tarea nueva con POST, sin la foto, y guarda el id del servidor', async () => {
    const tarea = tareas.agregar({ ...nueva, imagen: 'data:image/jpeg;base64,AAAA' });
    const promesa = sync.sincronizar();

    const post = await esperar('POST');
    expect(post.request.body).toMatchObject({ usuario: 'usuario-1', titulo: 'Comprar pan', prioridad: 'media' });
    expect(post.request.body).not.toHaveProperty('imagen');
    expect(post.request.body).not.toHaveProperty('id');
    post.flush({ ...post.request.body, id: 'srv-1' });
    (await esperar('GET')).flush([]);

    await expect(promesa).resolves.toMatchObject({ subidas: 1, fallidas: 0 });
    expect(tareas.obtenerPorId(tarea.id)).toMatchObject({ remotoId: 'srv-1', sincronizada: true });
    expect(sync.estado()).toBe('sincronizado');
    expect(sync.pendientes()).toBe(0);
  });

  it('actualiza con PUT una tarea que ya existe en el servidor', async () => {
    const tarea = tareas.agregar(nueva);
    tareas.marcarSincronizada(tarea.id, 'srv-9', tarea.actualizada);
    tareas.editar(tarea.id, { titulo: 'Comprar pan y leche' });

    const promesa = sync.sincronizar();
    const put = await esperar('PUT', `${url}/srv-9`);
    expect(put.request.body).toMatchObject({ id: 'srv-9', titulo: 'Comprar pan y leche' });
    put.flush(put.request.body);
    (await esperar('GET')).flush([]);
    await promesa;
    expect(tareas.obtenerPorId(tarea.id)?.sincronizada).toBe(true);
  });

  it('si la tarea ya no existe en el servidor (404), la vuelve a crear', async () => {
    const tarea = tareas.agregar(nueva);
    tareas.marcarSincronizada(tarea.id, 'srv-borrada', tarea.actualizada);
    tareas.editar(tarea.id, { completada: true });

    const promesa = sync.sincronizar();
    (await esperar('PUT', `${url}/srv-borrada`)).flush(null, { status: 404, statusText: 'Not Found' });
    const post = await esperar('POST');
    post.flush({ ...post.request.body, id: 'srv-nueva' });
    (await esperar('GET')).flush([]);
    await promesa;
    expect(tareas.obtenerPorId(tarea.id)?.remotoId).toBe('srv-nueva');
  });

  it('borra en el servidor las tareas eliminadas en el dispositivo', async () => {
    const tarea = tareas.agregar(nueva);
    tareas.marcarSincronizada(tarea.id, 'srv-5', tarea.actualizada);
    tareas.eliminar(tarea.id);

    const promesa = sync.sincronizar();
    (await esperar('DELETE', `${url}/srv-5`)).flush(null);
    (await esperar('GET')).flush([]);
    await expect(promesa).resolves.toMatchObject({ eliminadas: 1 });
    expect(tareas.eliminacionesPendientes()).toEqual([]);
  });

  it('descarga solo las tareas válidas de la persona que inició sesión', async () => {
    const promesa = sync.sincronizar();
    const get = await esperar('GET');
    expect(get.request.params.get('usuario')).toBe('usuario-1');
    get.flush([
      remota('srv-1'),
      remota('srv-2', { usuario: 'otra-persona' }),
      remota('srv-3', { prioridad: 'inventada' }),
      remota('srv-4', { titulo: '<script>x</script>Tarea limpia' }),
    ]);
    await expect(promesa).resolves.toMatchObject({ descargadas: 2 });
    expect(tareas.tareas().map(t => t.titulo).sort()).toEqual(['Tarea limpia', 'Tarea srv-1']);
    expect(tareas.tareas().every(t => t.sincronizada)).toBe(true);
  });

  it('no reemplaza cambios locales pendientes con datos del servidor', async () => {
    const tarea = tareas.agregar(nueva);
    tareas.marcarSincronizada(tarea.id, 'srv-1', tarea.actualizada);
    tareas.editar(tarea.id, { titulo: 'Cambio local' });

    const promesa = sync.sincronizar();
    (await esperar('PUT', `${url}/srv-1`)).flush(null, { status: 500, statusText: 'Error' });
    await vi.waitFor(() => servidor.expectOne(r => r.method === 'PUT')).then(r => r.flush(null, { status: 500, statusText: 'Error' }));
    await vi.waitFor(() => servidor.expectOne(r => r.method === 'PUT')).then(r => r.flush(null, { status: 500, statusText: 'Error' }));
    await promesa;
    expect(tareas.obtenerPorId(tarea.id)).toMatchObject({ titulo: 'Cambio local', sincronizada: false });
    expect(sync.estado()).toBe('error');
  });

  it('actualiza una tarea local si el servidor tiene una versión más reciente', async () => {
    const tarea = tareas.agregar(nueva);
    tareas.marcarSincronizada(tarea.id, 'srv-1', tarea.actualizada);

    const promesa = sync.sincronizar();
    (await esperar('GET')).flush([remota('srv-1', { titulo: 'Editada en otro equipo', actualizada: '2099-01-01T00:00:00.000Z' })]);
    await promesa;
    expect(tareas.obtenerPorId(tarea.id)?.titulo).toBe('Editada en otro equipo');
  });

  it('sin conexión, no envía nada y conserva los cambios en cola', async () => {
    tareas.agregar(nueva);
    sync.enLinea.set(false);
    await expect(sync.sincronizar()).resolves.toMatchObject({ subidas: 0 });
    servidor.expectNone(() => true);
    expect(sync.estado()).toBe('sin-conexion');
    expect(sync.pendientes()).toBe(1);
  });

  it('si el servidor está apagado, informa el error y mantiene las tareas pendientes', async () => {
    tareas.agregar(nueva);
    const promesa = sync.sincronizar();
    (await esperar('POST')).error(new ProgressEvent('error'));
    await promesa;
    expect(sync.estado()).toBe('error');
    expect(sync.mensaje()).toContain('No se pudo conectar');
    expect(sync.pendientes()).toBe(1);
    expect(sync.historial()[0].tipo).toBe('error');
  });

  it('rechaza una respuesta del servidor con datos inválidos', async () => {
    const tarea = tareas.agregar(nueva);
    const promesa = sync.sincronizar();
    (await esperar('POST')).flush({ id: 'srv-1', titulo: '' });
    (await esperar('GET')).flush([]);
    await expect(promesa).resolves.toMatchObject({ fallidas: 1 });
    expect(tareas.obtenerPorId(tarea.id)?.sincronizada).toBe(false);
  });

  it('evita dos sincronizaciones al mismo tiempo', async () => {
    const primera = sync.sincronizar();
    const segunda = sync.sincronizar();
    expect(segunda).toBe(primera);
    (await esperar('GET')).flush([]);
    await primera;
  });

  it('convierte la tarea al formato del servidor sin datos locales', () => {
    const tarea = tareas.agregar({ ...nueva, imagen: 'data:image/jpeg;base64,AAAA' });
    const dto = aRemota(tarea, 'usuario-1');
    expect(Object.keys(dto).sort()).toEqual(
      ['actualizada', 'avatar', 'categoria', 'completada', 'creada', 'descripcion', 'idExterno', 'origen', 'prioridad', 'titulo', 'ubicacion', 'usuario'].sort(),
    );
  });
});
