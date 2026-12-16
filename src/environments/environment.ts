/**
 * Configuración del entorno de desarrollo.
 *
 * Firebase Authentication: por defecto se usa el EMULADOR local de Firebase (npm run firebase),
 * así se puede desarrollar y probar sin crear cuentas reales.
 * Para usar tu proyecto real: copia aquí la configuración de la consola de Firebase
 * (Configuración del proyecto > Tus apps > Web) y cambia firebaseEmulador a null.
 *
 * En el emulador de Android, "localhost" funciona gracias a "adb reverse" (npm run emulador -- puertos).
 */
export const environment = {
  production: false,
  api: {
    /** Servidor propio (json-server) donde se guardan las tareas sincronizadas. */
    sincronizacion: 'http://localhost:3000',
    /** API pública desde la que se importan tareas. */
    importacion: 'https://jsonplaceholder.typicode.com',
    /** API pública que convierte coordenadas en una dirección. */
    geocodificacion: 'https://nominatim.openstreetmap.org',
  },
  firebase: {
    apiKey: 'demo-clave',
    authDomain: 'demo-mis-tareas.firebaseapp.com',
    projectId: 'demo-mis-tareas',
    appId: 'demo-mis-tareas',
  },
  /** Dirección del emulador de Firebase Authentication, o null para usar Firebase real. */
  firebaseEmulador: 'http://localhost:9099' as string | null,
};
