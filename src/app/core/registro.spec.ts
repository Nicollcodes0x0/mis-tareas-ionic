import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ErrorHandler } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import { environment } from '../../environments/environment';
import { AuthService } from '../services/auth.service';
import { crearAuthSimulado } from '../testing/simulados';

import { apiInterceptor, diagnosticoInterceptor, resumirUrl, tokenInterceptor } from './http';
import { ManejadorErrores } from './manejador-errores';
import { MAXIMO_ENTRADAS, RegistroService, ocultarDatosSensibles } from './registro';
import { RendimientoService } from './rendimiento';

describe('Herramientas de depuración', () => {
  beforeEach(() => {
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  describe('RegistroService', () => {
    it('oculta tokens, correos, contraseñas e imágenes antes de registrar', () => {
      const texto = ocultarDatosSensibles(
        'Bearer abc.def-123 eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.firma nicoll@correo.cl ' +
          '{"contrasena":"Clave1234"} data:image/jpeg;base64,AAAA',
      );
      expect(texto).not.toMatch(/abc\.def|eyJhbGci|nicoll@|Clave1234|AAAA/);
      expect(texto).toContain('n***@correo.cl');
    });

    it('guarda las entradas más recientes primero y conserva un máximo', () => {
      const registro = TestBed.inject(RegistroService);
      for (let i = 0; i < MAXIMO_ENTRADAS + 20; i++) registro.info('prueba', `evento ${i}`);
      expect(registro.entradas()).toHaveLength(MAXIMO_ENTRADAS);
      expect(registro.entradas()[0].mensaje).toBe(`evento ${MAXIMO_ENTRADAS + 19}`);
    });

    it('escribe en la consola con el prefijo [MisTareas] para filtrarlo en Logcat', () => {
      TestBed.inject(RegistroService).advertencia('gps', 'Señal débil');
      expect(console.warn).toHaveBeenCalledWith('[MisTareas][gps] Señal débil');
    });

    it('exporta el registro como texto, del evento más antiguo al más reciente', () => {
      const registro = TestBed.inject(RegistroService);
      registro.info('a', 'primero');
      registro.error('b', 'segundo', new Error('detalle'));
      const texto = registro.exportar();
      expect(texto.indexOf('primero')).toBeLessThan(texto.indexOf('segundo'));
      expect(texto).toContain('ERROR');
    });
  });

  it('ManejadorErrores captura los errores no controlados con su traza', () => {
    TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useClass: ManejadorErrores }] });
    TestBed.inject(ErrorHandler).handleError(new TypeError('x is undefined'));
    const [entrada] = TestBed.inject(RegistroService).entradas();
    expect(entrada).toMatchObject({ nivel: 'error', origen: 'app', mensaje: 'Error no controlado: x is undefined' });
    expect(entrada.detalle).toContain('TypeError');
  });

  describe('interceptores HTTP', () => {
    function configurar() {
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(withInterceptors([diagnosticoInterceptor, tokenInterceptor, apiInterceptor])),
          provideHttpClientTesting(),
          { provide: AuthService, useValue: crearAuthSimulado() },
        ],
      });
      return {
        http: TestBed.inject(HttpClient),
        control: TestBed.inject(HttpTestingController),
        rendimiento: TestBed.inject(RendimientoService),
        registro: TestBed.inject(RegistroService),
      };
    }

    it('mide la duración y el estado de cada petición', async () => {
      const { http, control, rendimiento } = configurar();
      const respuesta = firstValueFrom(http.get('https://jsonplaceholder.typicode.com/todos?_limit=3'));
      control.expectOne(() => true).flush([]);
      await respuesta;
      const [medicion] = rendimiento.peticiones();
      expect(medicion).toMatchObject({ metodo: 'GET', estado: 200, url: 'https://jsonplaceholder.typicode.com/todos' });
      expect(medicion.duracion).toBeGreaterThanOrEqual(0);
    });

    it('anota como advertencia las peticiones que fallan', async () => {
      const { http, control, registro } = configurar();
      const respuesta = firstValueFrom(http.get('https://nominatim.openstreetmap.org/reverse')).catch(e => e);
      control.expectOne(() => true).flush(null, { status: 503, statusText: 'Service Unavailable' });
      await respuesta;
      expect(registro.entradas()[0]).toMatchObject({ nivel: 'advertencia', origen: 'http' });
      expect(registro.entradas()[0].mensaje).toContain('503');
    });

    it('envía el token de Firebase solo al servidor propio, nunca a APIs de terceros', async () => {
      const { http, control } = configurar();
      const propia = firstValueFrom(http.get(`${environment.api.sincronizacion}/tareas`));
      const externa = firstValueFrom(http.get('https://jsonplaceholder.typicode.com/todos'));
      let peticiones: ReturnType<typeof control.match> = [];
      await vi.waitFor(() => {
        peticiones = [...peticiones, ...control.match(() => true)];
        if (peticiones.length < 2) throw new Error('Esperando las dos peticiones');
      });
      const alServidor = peticiones.find(p => p.request.url.startsWith(environment.api.sincronizacion))!;
      const aTerceros = peticiones.find(p => p.request.url.includes('jsonplaceholder'))!;
      expect(alServidor.request.headers.get('Authorization')).toBe('Bearer token-de-prueba');
      expect(aTerceros.request.headers.has('Authorization')).toBe(false);
      peticiones.forEach(p => p.flush([]));
      await Promise.all([propia, externa]);
    });

    it('el registro guarda la dirección sin parámetros (no guarda coordenadas)', () => {
      expect(resumirUrl('https://nominatim.openstreetmap.org/reverse?lat=-33.4&lon=-70.6')).toBe(
        'https://nominatim.openstreetmap.org/reverse',
      );
    });
  });

  it('el rendimiento queda disponible para las pruebas con Appium en window.__misTareas', () => {
    const rendimiento = TestBed.inject(RendimientoService);
    rendimiento.marcarArranque();
    rendimiento.registrarOperacion('Carga de tareas', 12.4);
    const global = window as unknown as { __misTareas: { rendimiento: () => { arranqueMs: number; operaciones: object } } };
    expect(global.__misTareas.rendimiento().arranqueMs).toBeGreaterThanOrEqual(0);
    expect(global.__misTareas.rendimiento().operaciones).toEqual({ 'Carga de tareas': 12 });
  });
});
