import { TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular';

import { ErrorUbicacion, PermisoDenegadoError } from '../core/errores';
import { CAMARA, GEOLOCALIZACION, PREFERENCIAS } from '../core/plugins';
import {
  POSICION_SANTIAGO, crearAlertasSimuladas, crearCamaraSimulada, crearGpsSimulado, crearPreferenciasEnMemoria
} from '../testing/simulados';

import { OPCIONES_GPS, UbicacionService } from './ubicacion.service';

describe('UbicacionService (GPS)', () => {
  function configurar(permiso = 'granted') {
    const gps = crearGpsSimulado(permiso);
    TestBed.configureTestingModule({
      providers: [
        { provide: GEOLOCALIZACION, useValue: gps },
        { provide: CAMARA, useValue: crearCamaraSimulada() },
        { provide: PREFERENCIAS, useValue: crearPreferenciasEnMemoria().plugin },
        { provide: AlertController, useValue: crearAlertasSimuladas().controlador },
      ],
    });
    return { servicio: TestBed.inject(UbicacionService), gps };
  }

  function posicion(latitude: number, longitude: number, accuracy: number) {
    return { ...POSICION_SANTIAGO, coords: { ...POSICION_SANTIAGO.coords, latitude, longitude, accuracy } };
  }

  it('pide la ubicación con alta precisión y un tiempo máximo de espera', async () => {
    const { servicio, gps } = configurar();
    await servicio.obtenerUbicacionActual();
    expect(gps.getCurrentPosition).toHaveBeenCalledWith(OPCIONES_GPS);
    expect(OPCIONES_GPS).toMatchObject({ enableHighAccuracy: true, timeout: 10_000 });
  });

  it('devuelve coordenadas validadas, redondeadas y con la fecha de la lectura', async () => {
    const { servicio } = configurar();
    await expect(servicio.obtenerUbicacionActual()).resolves.toEqual({
      latitud: -33.437211,
      longitud: -70.650602,
      precision: 12,
      fecha: '2026-11-20T15:30:00.000Z',
      direccion: null,
    });
  });

  it.each([
    ['latitud fuera de rango', posicion(123, -70, 10)],
    ['punto (0, 0)', posicion(0, 0, 10)],
    ['precisión inválida', posicion(-33, -70, Number.NaN)],
  ])('rechaza una lectura con %s', async (_caso, lectura) => {
    const { servicio, gps } = configurar();
    gps.getCurrentPosition.mockResolvedValueOnce(lectura);
    await expect(servicio.obtenerUbicacionActual()).rejects.toThrow('ubicación no válida');
  });

  it('no usa el GPS si el permiso está bloqueado', async () => {
    const { servicio, gps } = configurar('denied');
    await expect(servicio.obtenerUbicacionActual()).rejects.toBeInstanceOf(PermisoDenegadoError);
    expect(gps.getCurrentPosition).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: 1, message: 'User denied Geolocation' }, PermisoDenegadoError, 'permiso'],
    [{ code: 3, message: 'Timeout expired' }, ErrorUbicacion, 'tardó demasiado'],
    [new Error('location disabled'), ErrorUbicacion, 'Activa la ubicación'],
    [{ code: 2, message: 'Position unavailable' }, ErrorUbicacion, 'No se pudo obtener'],
  ])('traduce el error del GPS %o', async (errorGps, tipo, texto) => {
    const { servicio, gps } = configurar();
    gps.getCurrentPosition.mockRejectedValueOnce(errorGps);
    const error = await servicio.obtenerUbicacionActual().catch(e => e);
    expect(error).toBeInstanceOf(tipo);
    expect(error.message).toContain(texto);
  });
});
