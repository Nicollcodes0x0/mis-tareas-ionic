import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Configuración de Capacitor para generar la app nativa de Android.
 * - androidScheme https: la app se sirve desde https://localhost dentro del WebView,
 *   un "contexto seguro" que permite usar Web Crypto (cifrado) y Firebase.
 * - loggingBehavior debug: los mensajes de la app aparecen en Logcat solo en compilaciones de depuración.
 * - webContentsDebuggingEnabled: Capacitor lo activa solo en compilaciones de depuración,
 *   lo que permite inspeccionar la app con chrome://inspect. En la versión de producción queda desactivado.
 */
const config: CapacitorConfig = {
  appId: 'cl.ipss.mistareas',
  appName: 'Mis Tareas',
  webDir: 'www',
  loggingBehavior: 'debug',
  server: {
    androidScheme: 'https',
  },
  android: {
    // Nunca permitir contenido mixto (http dentro de https) ni capturas en segundo plano de datos privados.
    allowMixedContent: false,
  },
};

export default config;
