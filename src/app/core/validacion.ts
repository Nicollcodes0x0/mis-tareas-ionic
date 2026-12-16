/**
 * Funciones puras de validación y limpieza de datos.
 * Todo dato que viene de un periférico (GPS) o de una API externa pasa por aquí
 * antes de guardarse, para asegurar que sea del tipo y rango esperado.
 */

export interface Coordenadas {
  latitud: number;
  longitud: number;
  precision: number;
}

/**
 * Elimina bloques de código (script y style), etiquetas HTML y caracteres de control,
 * colapsa espacios y limita el largo.
 */
export function limpiarTexto(valor: unknown, largoMaximo: number): string {
  if (typeof valor !== 'string') return '';
  return valor
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<[^>]*>/g, '')
    // eslint-disable-next-line no-control-regex -- se eliminan a propósito los caracteres de control
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, largoMaximo);
}

/** Pone en mayúscula la primera letra. */
export function capitalizar(texto: string): string {
  return texto ? texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1) : texto;
}

function esNumeroFinito(valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isFinite(valor);
}

/**
 * Valida coordenadas del GPS: deben ser números finitos dentro del rango geográfico,
 * con una precisión positiva. Se descarta el punto (0, 0), típico de una lectura vacía.
 */
export function validarCoordenadas(latitud: unknown, longitud: unknown, precision: unknown): Coordenadas | null {
  if (!esNumeroFinito(latitud) || !esNumeroFinito(longitud)) return null;
  if (latitud < -90 || latitud > 90 || longitud < -180 || longitud > 180) return null;
  if (latitud === 0 && longitud === 0) return null;
  const precisionValida = esNumeroFinito(precision) && precision >= 0 ? precision : NaN;
  if (Number.isNaN(precisionValida)) return null;
  return {
    latitud: Math.round(latitud * 1e6) / 1e6,
    longitud: Math.round(longitud * 1e6) / 1e6,
    precision: Math.round(precisionValida),
  };
}

/** Una lectura se considera precisa si el margen de error es de 100 metros o menos. */
export function esUbicacionPrecisa(precision: number): boolean {
  return precision <= 100;
}

/** Comprueba que una cadena sea una imagen en formato data URL (JPEG, PNG o WebP). */
export function esImagenDataUrl(valor: unknown): valor is string {
  return typeof valor === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(valor);
}

/** Tamaño aproximado en bytes de una imagen en base64. */
export function tamanoDataUrl(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor((base64.length * 3) / 4);
}

/** Valida el formato de un correo electrónico. */
export function esCorreoValido(correo: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo) && correo.length <= 120;
}

/** Requisitos de una contraseña segura, para mostrarlos mientras se escribe. */
export function requisitosContrasena(contrasena: string): { texto: string; cumple: boolean }[] {
  return [
    { texto: 'Entre 8 y 64 caracteres', cumple: contrasena.length >= 8 && contrasena.length <= 64 },
    { texto: 'Una letra mayúscula', cumple: /[A-ZÁÉÍÓÚÑ]/.test(contrasena) },
    { texto: 'Una letra minúscula', cumple: /[a-záéíóúñ]/.test(contrasena) },
    { texto: 'Un número', cumple: /\d/.test(contrasena) },
  ];
}

/** Contraseña de 8 a 64 caracteres, con mayúscula, minúscula y número. */
export function esContrasenaSegura(contrasena: string): boolean {
  return requisitosContrasena(contrasena).every(r => r.cumple);
}

/** Estructura de una tarea en JSONPlaceholder (/todos). */
export interface TodoExterno {
  userId: number;
  id: number;
  title: string;
  completed: boolean;
}

/** Valida que un elemento recibido de JSONPlaceholder tenga la forma esperada. */
export function esTodoExterno(valor: unknown): valor is TodoExterno {
  if (!valor || typeof valor !== 'object') return false;
  const v = valor as Record<string, unknown>;
  return (
    Number.isInteger(v['userId']) &&
    Number.isInteger(v['id']) &&
    (v['id'] as number) > 0 &&
    typeof v['title'] === 'string' &&
    limpiarTexto(v['title'], 200).length > 0 &&
    typeof v['completed'] === 'boolean'
  );
}

const PRIORIDADES_VALIDAS = ['alta', 'media', 'baja'];
const CATEGORIAS_VALIDAS = ['estudio', 'trabajo', 'personal', 'hogar'];

/** Valida una tarea recibida desde el servidor de sincronización. */
export function esTareaRemotaValida(valor: unknown): boolean {
  if (!valor || typeof valor !== 'object') return false;
  const v = valor as Record<string, unknown>;
  const ubicacion = v['ubicacion'] as Record<string, unknown> | null | undefined;
  const ubicacionValida =
    ubicacion === null ||
    ubicacion === undefined ||
    validarCoordenadas(ubicacion['latitud'], ubicacion['longitud'], ubicacion['precision']) !== null;
  return (
    typeof v['id'] === 'string' &&
    v['id'].length > 0 &&
    typeof v['usuario'] === 'string' &&
    typeof v['titulo'] === 'string' &&
    limpiarTexto(v['titulo'], 60).length > 0 &&
    typeof v['descripcion'] === 'string' &&
    PRIORIDADES_VALIDAS.includes(v['prioridad'] as string) &&
    CATEGORIAS_VALIDAS.includes(v['categoria'] as string) &&
    typeof v['completada'] === 'boolean' &&
    typeof v['creada'] === 'string' &&
    !Number.isNaN(Date.parse(v['creada'])) &&
    typeof v['actualizada'] === 'string' &&
    !Number.isNaN(Date.parse(v['actualizada'])) &&
    ubicacionValida
  );
}
