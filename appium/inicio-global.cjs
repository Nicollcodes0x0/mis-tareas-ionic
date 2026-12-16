/**
 * Antes de las pruebas: inicia el servidor de Appium (si no está abierto)
 * y revisa que el emulador, la app compilada y los servidores de desarrollo estén listos.
 */
const { spawn } = require('node:child_process');
const { existsSync, mkdirSync, openSync } = require('node:fs');
const { join } = require('node:path');
const { RUTA_APK, PUERTO_APPIUM } = require('./configuracion.cjs');

/** Appium necesita saber dónde está el SDK de Android y Java (Android Studio trae ambos). */
function entornoAndroid() {
  const entorno = { ...process.env };
  const sdk = [
    entorno.ANDROID_HOME,
    entorno.ANDROID_SDK_ROOT,
    entorno.LOCALAPPDATA && join(entorno.LOCALAPPDATA, 'Android', 'Sdk'),
    join(require('node:os').homedir(), 'Library', 'Android', 'sdk'),
    join(require('node:os').homedir(), 'Android', 'Sdk'),
  ].find(ruta => ruta && existsSync(ruta));
  if (!sdk) throw new Error('No se encontró el SDK de Android. Instala Android Studio o define la variable ANDROID_HOME.');
  entorno.ANDROID_HOME = sdk;
  entorno.ANDROID_SDK_ROOT = sdk;
  if (!entorno.JAVA_HOME) {
    const java = [
      'C:\\Program Files\\Android\\Android Studio\\jbr',
      '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
      '/opt/android-studio/jbr',
    ].find(ruta => existsSync(ruta));
    if (java) entorno.JAVA_HOME = java;
  }
  return entorno;
}

async function responde(url) {
  try {
    const respuesta = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return respuesta.status < 500;
  } catch {
    return false;
  }
}

module.exports = async () => {
  if (!existsSync(RUTA_APK)) {
    throw new Error(`No se encontró la app compilada (${RUTA_APK}). Ejecuta primero: npm run android:apk`);
  }
  if (!(await responde('http://127.0.0.1:3000/tareas'))) {
    console.warn('\n[Aviso] El servidor json-server (puerto 3000) no responde: la prueba de sincronización fallará. Ejecuta: npm run servidores');
  }
  if (!(await responde('http://127.0.0.1:9099'))) {
    console.warn('\n[Aviso] El emulador de Firebase (puerto 9099) no responde. Si usas Firebase real, ignora este aviso.');
  }

  if (await responde(`http://127.0.0.1:${PUERTO_APPIUM}/status`)) return;

  const carpetaReportes = join(__dirname, '..', 'reportes');
  mkdirSync(carpetaReportes, { recursive: true });
  const registro = openSync(join(carpetaReportes, 'appium.log'), 'a');
  // --relaxed-security permite usar "adb shell" desde las pruebas (solo en el computador de desarrollo).
  const servidor = spawn(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['appium', '--port', String(PUERTO_APPIUM), '--relaxed-security', '--log-level', 'info'],
    {
      stdio: ['ignore', registro, registro],
      shell: process.platform === 'win32',
      detached: process.platform !== 'win32',
      env: entornoAndroid(),
    },
  );
  globalThis.__SERVIDOR_APPIUM__ = servidor;

  for (let i = 0; i < 60; i++) {
    if (await responde(`http://127.0.0.1:${PUERTO_APPIUM}/status`)) return;
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error('Appium no inició en 60 segundos. Revisa reportes/appium.log');
};
