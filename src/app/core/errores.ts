/** Errores propios de la aplicación, con un mensaje pensado para mostrarse a la persona usuaria. */
export class ErrorApp extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = new.target.name;
  }
}

/** La persona usuaria negó (o tiene bloqueado) un permiso del dispositivo. */
export class PermisoDenegadoError extends ErrorApp {}

/** La persona usuaria decidió no conceder el permiso por ahora. */
export class PermisoCanceladoError extends ErrorApp {}

/** Falla al usar la cámara o al procesar la imagen. */
export class ErrorCamara extends ErrorApp {}

/** Falla al obtener o validar la ubicación. */
export class ErrorUbicacion extends ErrorApp {}

/** Falla de validación de datos. */
export class ErrorValidacion extends ErrorApp {}

/** Falla al comunicarse con un servicio web o API. */
export class ErrorApi extends ErrorApp {
  constructor(
    mensaje: string,
    readonly estado: number,
  ) {
    super(mensaje);
  }

  /** Indica si vale la pena reintentar la petición (sin conexión, tiempo agotado o error del servidor). */
  get reintentable(): boolean {
    return this.estado === 0 || this.estado === 408 || this.estado >= 500;
  }
}

/** Obtiene un texto legible desde cualquier error. */
export function mensajeDeError(error: unknown, porDefecto = 'Ocurrió un error inesperado'): string {
  if (error instanceof ErrorApp) return error.message;
  return porDefecto;
}
