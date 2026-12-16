/** Datos comunes de las pruebas con Appium. */
const { join } = require('node:path');

const PAQUETE = 'cl.ipss.mistareas';

module.exports = {
  PAQUETE,
  PUERTO_APPIUM: Number(process.env.PUERTO_APPIUM ?? 4723),
  RUTA_APK: join(__dirname, '..', 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
  CONTEXTO_WEB: `WEBVIEW_${PAQUETE}`,
  /** Emulador en el que se prueba (lo define scripts/pruebas-emuladores.mjs). */
  DISPOSITIVO: process.env.DISPOSITIVO ?? 'emulator-5554',
  CONTRASENA: 'Clave1234',
  /** Coordenadas de prueba: Plaza de Armas de Santiago. */
  SANTIAGO: { latitude: -33.4372, longitude: -70.6506, altitude: 570 },
  VALPARAISO: { latitude: -33.0472, longitude: -71.6127, altitude: 10 },
};
