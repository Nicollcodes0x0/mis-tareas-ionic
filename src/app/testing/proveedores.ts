import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular';

import { apiInterceptor } from '../core/http';
import { CAMARA, GEOLOCALIZACION, PREFERENCIAS } from '../core/plugins';
import { AuthService } from '../services/auth.service';

import { crearAuthSimulado, crearCamaraSimulada, crearGpsSimulado, crearPreferenciasEnMemoria } from './simulados';

/** Proveedores para probar páginas completas sin dispositivo ni servidor. */
export function proveedoresDePrueba(): (Provider | EnvironmentProviders)[] {
  return [
    provideIonicAngular(),
    provideRouter([]),
    provideHttpClient(withInterceptors([apiInterceptor])),
    provideHttpClientTesting(),
    { provide: PREFERENCIAS, useValue: crearPreferenciasEnMemoria({ 'sincronizacion-automatica': false }).plugin },
    { provide: CAMARA, useValue: crearCamaraSimulada() },
    { provide: GEOLOCALIZACION, useValue: crearGpsSimulado() },
    { provide: AuthService, useValue: crearAuthSimulado() },
  ];
}
