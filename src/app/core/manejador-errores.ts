import type { ErrorHandler} from '@angular/core';
import { Injectable, inject } from '@angular/core';

import { RegistroService } from './registro';

/**
 * Captura los errores no controlados de toda la app (reemplaza el ErrorHandler de Angular).
 * En vez de perderse en la consola, quedan en el registro con su traza (stack),
 * visibles en la página Diagnóstico y en Logcat, para encontrar su origen en el emulador.
 */
@Injectable()
export class ManejadorErrores implements ErrorHandler {
  private readonly registro = inject(RegistroService);

  handleError(error: unknown): void {
    const original = (error as { rejection?: unknown })?.rejection ?? error;
    const mensaje = original instanceof Error ? original.message : String(original);
    this.registro.error('app', `Error no controlado: ${mensaje}`, original);
  }
}
