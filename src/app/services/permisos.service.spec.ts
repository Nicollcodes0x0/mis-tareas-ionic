import { TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular';

import { PermisoCanceladoError, PermisoDenegadoError } from '../core/errores';
import { CAMARA, GEOLOCALIZACION, PREFERENCIAS } from '../core/plugins';
import {
  crearAlertasSimuladas, crearCamaraSimulada, crearGpsSimulado, crearPreferenciasEnMemoria
} from '../testing/simulados';

import { PermisosService, traducirEstado } from './permisos.service';

describe('PermisosService', () => {
  function configurar(opciones: { camara?: string; gps?: string; respuesta?: 'confirm' | 'cancel' } = {}) {
    const camara = crearCamaraSimulada(opciones.camara ?? 'prompt');
    const gps = crearGpsSimulado(opciones.gps ?? 'prompt');
    const alertas = crearAlertasSimuladas(opciones.respuesta ?? 'confirm');
    const preferencias = crearPreferenciasEnMemoria();
    TestBed.configureTestingModule({
      providers: [
        { provide: CAMARA, useValue: camara },
        { provide: GEOLOCALIZACION, useValue: gps },
        { provide: PREFERENCIAS, useValue: preferencias.plugin },
        { provide: AlertController, useValue: alertas.controlador },
      ],
    });
    return { servicio: TestBed.inject(PermisosService), camara, gps, alertas, preferencias };
  }

  it('traduce los estados de Capacitor', () => {
    expect(traducirEstado('granted')).toBe('concedido');
    expect(traducirEstado('limited')).toBe('concedido');
    expect(traducirEstado('denied')).toBe('denegado');
    expect(traducirEstado('prompt-with-rationale')).toBe('preguntar');
    expect(traducirEstado(undefined)).toBe('no-disponible');
  });

  it('no pregunta nada si el permiso ya está concedido', async () => {
    const { servicio, camara, alertas } = configurar({ camara: 'granted' });
    await servicio.asegurar('camara');
    expect(camara.requestPermissions).not.toHaveBeenCalled();
    expect(alertas.controlador.create).not.toHaveBeenCalled();
    expect(servicio.estados().camara).toBe('concedido');
  });

  it('explica para qué se usa el permiso antes de solicitarlo', async () => {
    const { servicio, camara, alertas } = configurar({ camara: 'prompt' });
    await servicio.asegurar('camara');
    expect(alertas.creadas[0].message).toContain('solo cuando tú presionas');
    expect(camara.requestPermissions).toHaveBeenCalledWith({ permissions: ['camera'] });
  });

  it('muestra la explicación solo la primera vez', async () => {
    const { servicio, alertas } = configurar({ gps: 'prompt' });
    await servicio.asegurar('ubicacion');
    await servicio.asegurar('ubicacion');
    expect(alertas.controlador.create).toHaveBeenCalledTimes(1);
  });

  it('no solicita el permiso si la persona elige "Ahora no"', async () => {
    const { servicio, gps } = configurar({ gps: 'prompt', respuesta: 'cancel' });
    await expect(servicio.asegurar('ubicacion')).rejects.toBeInstanceOf(PermisoCanceladoError);
    expect(gps.requestPermissions).not.toHaveBeenCalled();
  });

  it('si el permiso está bloqueado, explica cómo activarlo y no vuelve a pedirlo', async () => {
    const { servicio, gps, alertas } = configurar({ gps: 'denied' });
    await expect(servicio.asegurar('ubicacion')).rejects.toBeInstanceOf(PermisoDenegadoError);
    expect(gps.requestPermissions).not.toHaveBeenCalled();
    expect(alertas.creadas[0].message).toContain('Ajustes');
    expect(servicio.estados().ubicacion).toBe('denegado');
  });

  it('informa cuando la persona rechaza la solicitud del sistema', async () => {
    const { servicio, camara } = configurar({ camara: 'prompt' });
    camara.requestPermissions.mockResolvedValueOnce({ camera: 'denied', photos: 'denied' });
    await expect(servicio.asegurar('camara')).rejects.toBeInstanceOf(PermisoDenegadoError);
  });

  it('en el navegador, donde no existe la solicitud previa, deja que el navegador pregunte', async () => {
    const { servicio, camara } = configurar({ camara: 'prompt' });
    camara.requestPermissions.mockRejectedValueOnce(new Error('Not implemented on web.'));
    await expect(servicio.asegurar('camara')).resolves.toBeUndefined();
    expect(servicio.estados().camara).toBe('preguntar');
  });
});
