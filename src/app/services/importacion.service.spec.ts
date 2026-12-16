import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { ErrorApi } from '../core/errores';
import { apiInterceptor } from '../core/http';
import { PREFERENCIAS } from '../core/plugins';
import { crearAuthSimulado, crearPreferenciasEnMemoria, esperarCarga } from '../testing/simulados';

import { AuthService } from './auth.service';
import { ImportacionService, convertirTodo } from './importacion.service';
import { TareasService } from './tareas.service';

describe('ImportacionService (API externa JSONPlaceholder)', () => {
  const base = environment.api.importacion;
  let servicio: ImportacionService;
  let tareas: TareasService;
  let servidor: HttpTestingController;

  const todos = [
    { userId: 1, id: 1, title: 'delectus aut autem', completed: false },
    { userId: 1, id: 2, title: 'quis ut nam facilis', completed: true },
    { userId: 2, id: 3, title: '<b>fugiat</b> veniam minus', completed: false },
  ];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
        { provide: PREFERENCIAS, useValue: crearPreferenciasEnMemoria().plugin },
        { provide: AuthService, useValue: crearAuthSimulado() },
      ],
    });
    servicio = TestBed.inject(ImportacionService);
    tareas = TestBed.inject(TareasService);
    servidor = TestBed.inject(HttpTestingController);
    await esperarCarga(tareas);
  });

  afterEach(() => servidor.verify());

  async function responder(lista: (object | null)[], usuarios: object[] = [{ id: 1, name: 'Leanne Graham' }, { id: 2, name: 'Ervin Howell' }]) {
    (await vi.waitFor(() => servidor.expectOne(r => r.url === `${base}/todos`))).flush(lista);
    (await vi.waitFor(() => servidor.expectOne(`${base}/users`))).flush(usuarios);
  }

  it('convierte una tarea externa al formato de la app', () => {
    expect(convertirTodo(todos[0], 'Leanne Graham')).toEqual({
      titulo: 'Delectus aut autem',
      descripcion: 'Importada desde JSONPlaceholder. Responsable: Leanne Graham',
      prioridad: 'media',
      categoria: 'trabajo',
      completada: false,
      origen: 'importada',
      idExterno: 1,
    });
  });

  it('pide la cantidad elegida y agrega las tareas con el nombre del responsable', async () => {
    const promesa = servicio.importar(3);
    const peticion = await vi.waitFor(() => servidor.expectOne(r => r.url === `${base}/todos`));
    expect(peticion.request.params.get('_limit')).toBe('3');
    peticion.flush(todos);
    (await vi.waitFor(() => servidor.expectOne(`${base}/users`))).flush([{ id: 1, name: 'Leanne Graham' }]);

    await expect(promesa).resolves.toEqual({ importadas: 3, duplicadas: 0, invalidas: 0 });
    expect(tareas.total()).toBe(3);
    expect(tareas.tareas().find(t => t.idExterno === 1)?.descripcion).toContain('Leanne Graham');
  });

  it('limpia el HTML de los títulos recibidos', async () => {
    const promesa = servicio.importar(3);
    await responder(todos);
    await promesa;
    expect(tareas.tareas().find(t => t.idExterno === 3)?.titulo).toBe('Fugiat veniam minus');
  });

  it('descarta los elementos con datos inválidos', async () => {
    const promesa = servicio.importar(5);
    await responder([...todos, { id: 'x', title: 5 }, null]);
    await expect(promesa).resolves.toMatchObject({ importadas: 3, invalidas: 2 });
  });

  it('no importa dos veces la misma tarea', async () => {
    const primera = servicio.importar(3);
    await responder(todos);
    await primera;

    const segunda = servicio.importar(3);
    (await vi.waitFor(() => servidor.expectOne(r => r.url === `${base}/todos`))).flush(todos);
    await expect(segunda).resolves.toEqual({ importadas: 0, duplicadas: 3, invalidas: 0 });
    expect(tareas.total()).toBe(3);
  });

  it('importa igual si falla la consulta de datos adicionales', async () => {
    const promesa = servicio.importar(1);
    (await vi.waitFor(() => servidor.expectOne(r => r.url === `${base}/todos`))).flush([todos[0]]);
    (await vi.waitFor(() => servidor.expectOne(`${base}/users`))).flush(null, { status: 500, statusText: 'Error' });
    await expect(promesa).resolves.toMatchObject({ importadas: 1 });
    expect(tareas.tareas()[0].descripcion).toBe('Importada desde JSONPlaceholder');
  });

  it('informa un error claro si la API responde con un formato inesperado', async () => {
    const promesa = servicio.importar(3);
    (await vi.waitFor(() => servidor.expectOne(r => r.url === `${base}/todos`))).flush({ mensaje: 'hola' });
    await expect(promesa).rejects.toBeInstanceOf(ErrorApi);
    expect(tareas.total()).toBe(0);
  });

  it('limita la cantidad a un máximo de 20 por importación', async () => {
    const promesa = servicio.importar(500);
    const peticion = await vi.waitFor(() => servidor.expectOne(r => r.url === `${base}/todos`));
    expect(peticion.request.params.get('_limit')).toBe('20');
    peticion.flush([]);
    (await vi.waitFor(() => servidor.expectOne(`${base}/users`))).flush([]);
    await promesa;
  });
});
