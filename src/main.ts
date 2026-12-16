import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ErrorHandler, provideBrowserGlobalErrorListeners } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import {
  PreloadAllModules,
  RouteReuseStrategy,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { IonicRouteStrategy, provideIonicAngular } from '@ionic/angular';
import { defineCustomElements } from '@ionic/pwa-elements/loader';

import { AppComponent } from './app/app.component';
import { routes } from './app/app.routes';
import { apiInterceptor, diagnosticoInterceptor, tokenInterceptor } from './app/core/http';
import { ManejadorErrores } from './app/core/manejador-errores';
import { RegistroService } from './app/core/registro';
import { RendimientoService } from './app/core/rendimiento';

// Componentes web que permiten usar la cámara al probar la app en el navegador.
defineCustomElements(window);

bootstrapApplication(AppComponent, {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    // Los errores de toda la app (también los de setTimeout y las promesas sin controlar) llegan al ManejadorErrores.
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: ManejadorErrores },
    provideIonicAngular(),
    provideRouter(routes, withPreloading(PreloadAllModules), withComponentInputBinding()),
    provideHttpClient(withInterceptors([diagnosticoInterceptor, tokenInterceptor, apiInterceptor])),
  ],
})
  .then(app => {
    const registro = app.injector.get(RegistroService);
    app.injector.get(RendimientoService).marcarArranque();
    registro.info('app', 'La aplicación terminó de iniciar');
  })
  .catch(error => console.error('[MisTareas][app] No se pudo iniciar la aplicación', error));
