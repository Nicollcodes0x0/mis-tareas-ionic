import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { ErrorApi } from './errores';
import { TIEMPO_ESPERA, apiInterceptor, esUrlSegura, reintentar } from './http';

describe('Comunicación HTTP segura (interceptor)', () => {
  let http: HttpClient;
  let servidor: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpClient);
    servidor = TestBed.inject(HttpTestingController);
  });

  afterEach(() => servidor.verify());

  it('solo permite HTTPS, salvo en la red local', () => {
    expect(esUrlSegura('https://jsonplaceholder.typicode.com/todos')).toBe(true);
    expect(esUrlSegura('http://localhost:3000/tareas')).toBe(true);
    expect(esUrlSegura('http://192.168.1.20:3000/tareas')).toBe(true);
    expect(esUrlSegura('http://sitio-externo.com/datos')).toBe(false);
    expect(esUrlSegura('ftp://localhost/archivo')).toBe(false);
  });

  it('bloquea una petición insegura antes de enviarla', async () => {
    const promesa = firstValueFrom(http.get('http://sitio-externo.com/datos'));
    await expect(promesa).rejects.toMatchObject({ message: expect.stringContaining('HTTPS') });
    servidor.expectNone('http://sitio-externo.com/datos');
  });

  it('pide respuestas en formato JSON', () => {
    http.get('https://api.ejemplo.cl/datos').subscribe();
    const peticion = servidor.expectOne('https://api.ejemplo.cl/datos');
    expect(peticion.request.headers.get('Accept')).toBe('application/json');
    peticion.flush({});
  });

  it.each([
    [0, 'No se pudo conectar'],
    [404, 'No se encontró'],
    [429, 'Demasiadas solicitudes'],
    [400, 'rechazó la solicitud'],
    [503, 'El servidor tuvo un problema'],
  ])('convierte el error HTTP %i en un mensaje claro', async (estado, texto) => {
    const promesa = firstValueFrom(http.get('https://api.ejemplo.cl/datos'));
    servidor.expectOne('https://api.ejemplo.cl/datos').flush(null, { status: estado, statusText: 'Error' });
    const error = await promesa.catch(e => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error.estado).toBe(estado);
    expect(error.message).toContain(texto);
  });

  it('cancela la petición si el servidor tarda más que el tiempo máximo', async () => {
    const promesa = firstValueFrom(
      http.get('https://api.ejemplo.cl/lento', { context: new HttpContext().set(TIEMPO_ESPERA, 20) }),
    );
    const peticion = servidor.expectOne('https://api.ejemplo.cl/lento');
    const error = await promesa.catch(e => e);
    expect(error).toBeInstanceOf(ErrorApi);
    expect(error.estado).toBe(408);
    expect(peticion.cancelled).toBe(true);
  });

  it('reintenta solo los errores temporales', async () => {
    const promesa = firstValueFrom(http.get('https://api.ejemplo.cl/datos').pipe(reintentar(2, 1)));
    servidor.expectOne('https://api.ejemplo.cl/datos').flush(null, { status: 503, statusText: 'No disponible' });
    await vi.waitFor(() => servidor.expectOne('https://api.ejemplo.cl/datos').flush({ ok: true }));
    await expect(promesa).resolves.toEqual({ ok: true });
  });

  it('no reintenta un error permanente (400)', async () => {
    const promesa = firstValueFrom(http.get('https://api.ejemplo.cl/datos').pipe(reintentar(2, 1)));
    servidor.expectOne('https://api.ejemplo.cl/datos').flush(null, { status: 400, statusText: 'Mal' });
    await expect(promesa).rejects.toMatchObject({ estado: 400 });
    await new Promise(r => setTimeout(r, 10));
    servidor.expectNone('https://api.ejemplo.cl/datos');
  });
});
