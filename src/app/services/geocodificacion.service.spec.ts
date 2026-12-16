import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { environment } from '../../environments/environment';
import { apiInterceptor } from '../core/http';

import { GeocodificacionService, armarDireccion } from './geocodificacion.service';

describe('GeocodificacionService (dirección desde OpenStreetMap)', () => {
  let servicio: GeocodificacionService;
  let servidor: HttpTestingController;
  const url = `${environment.api.geocodificacion}/reverse`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(GeocodificacionService);
    servidor = TestBed.inject(HttpTestingController);
  });

  afterEach(() => servidor.verify());

  it('arma una dirección corta y legible', () => {
    expect(
      armarDireccion({
        address: { road: 'Catedral', house_number: '1001', suburb: 'Santiago Centro', city: 'Santiago' },
      }),
    ).toBe('Catedral 1001, Santiago Centro, Santiago');
  });

  it('limpia textos peligrosos recibidos de la API', () => {
    expect(armarDireccion({ address: { road: '<img src=x onerror=alert(1)>Catedral', city: 'Santiago' } })).toBe(
      'Catedral, Santiago',
    );
  });

  it('usa el nombre completo si no hay detalles de la dirección', () => {
    expect(armarDireccion({ display_name: 'Plaza de Armas, Santiago, Chile' })).toBe('Plaza de Armas, Santiago, Chile');
    expect(armarDireccion({})).toBeNull();
  });

  it('consulta la API con las coordenadas y en español', async () => {
    const promesa = servicio.obtenerDireccion(-33.437211, -70.650602);
    const peticion = await vi.waitFor(() => servidor.expectOne(r => r.url === url));
    expect(peticion.request.params.get('lat')).toBe('-33.437211');
    expect(peticion.request.params.get('lon')).toBe('-70.650602');
    expect(peticion.request.params.get('format')).toBe('jsonv2');
    expect(peticion.request.params.get('accept-language')).toBe('es');
    peticion.flush({ address: { road: 'Catedral', city: 'Santiago' } });
    await expect(promesa).resolves.toBe('Catedral, Santiago');
  });

  it('guarda en caché el resultado para no repetir la consulta', async () => {
    const primera = servicio.obtenerDireccion(-33.437211, -70.650602);
    (await vi.waitFor(() => servidor.expectOne(r => r.url === url))).flush({ address: { road: 'Catedral' } });
    await primera;
    await expect(servicio.obtenerDireccion(-33.43721, -70.6506)).resolves.toBe('Catedral');
    servidor.expectNone(r => r.url === url);
  });

  it('si la API falla, devuelve null y la tarea conserva sus coordenadas', async () => {
    const promesa = servicio.obtenerDireccion(-33.4, -70.6);
    (await vi.waitFor(() => servidor.expectOne(r => r.url === url))).flush(null, { status: 500, statusText: 'Error' });
    await expect(promesa).resolves.toBeNull();
  });

  it('no consulta la API con coordenadas inválidas', async () => {
    await expect(servicio.obtenerDireccion(500, 10)).resolves.toBeNull();
    servidor.expectNone(r => r.url === url);
  });
});
