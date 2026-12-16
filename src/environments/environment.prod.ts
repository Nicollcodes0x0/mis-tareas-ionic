/**
 * Configuración del entorno de producción (ng build y la app de Android).
 *
 * Firebase Authentication: pega aquí la configuración de tu proyecto real
 * (consola de Firebase > Configuración del proyecto > Tus apps > Web).
 * Mientras no la pegues, se usa el emulador local igual que en desarrollo.
 */
const firebase = {
  apiKey: 'demo-clave',
  authDomain: 'demo-mis-tareas.firebaseapp.com',
  projectId: 'demo-mis-tareas',
  appId: 'demo-mis-tareas',
};

export const environment = {
  production: true,
  api: {
    /** Servidor propio (json-server). En el emulador de Android llega al computador con adb reverse. */
    sincronizacion: 'http://localhost:3000',
    /** API pública desde la que se importan tareas. */
    importacion: 'https://jsonplaceholder.typicode.com',
    /** API pública que convierte coordenadas en una dirección. */
    geocodificacion: 'https://nominatim.openstreetmap.org',
  },
  firebase,
  /** Con un proyecto real (apiKey distinta de "demo-clave") se usa Firebase en la nube. */
  firebaseEmulador: (firebase.apiKey === 'demo-clave' ? 'http://localhost:9099' : null) as string | null,
};
