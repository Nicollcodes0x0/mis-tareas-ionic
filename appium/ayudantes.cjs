/**
 * Funciones de ayuda para las pruebas con Appium.
 * La app es híbrida: la interfaz vive en un WebView (contexto WEBVIEW) y los diálogos
 * de permisos y la cámara son del sistema Android (contexto NATIVE_APP). Estas funciones
 * permiten pasar de un contexto a otro y esperar los elementos de forma segura.
 */
const { execFileSync } = require('node:child_process');
const { existsSync, mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { remote } = require('webdriverio');
const { CONTEXTO_WEB, CONTRASENA, DISPOSITIVO, PAQUETE, PUERTO_APPIUM, RUTA_APK } = require('./configuracion.cjs');

function rutaAdb() {
  const sdk = [process.env.ANDROID_HOME, process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk')]
    .filter(Boolean)
    .find(ruta => existsSync(ruta));
  const ejecutable = process.platform === 'win32' ? 'adb.exe' : 'adb';
  return sdk && existsSync(join(sdk, 'platform-tools', ejecutable)) ? join(sdk, 'platform-tools', ejecutable) : 'adb';
}

/** Conecta los puertos del emulador con el computador (json-server y emulador de Firebase). */
function conectarPuertos() {
  for (const puerto of [3000, 9099]) {
    try {
      execFileSync(rutaAdb(), ['-s', DISPOSITIVO, 'reverse', `tcp:${puerto}`, `tcp:${puerto}`], { stdio: 'ignore' });
    } catch {
      // Si falla, las pruebas que usan el servidor lo informarán.
    }
  }
}

/**
 * Abre una sesión de Appium con la app instalada en el emulador.
 * Con limpiar=true se borran los datos de la app (estado inicial, sin permisos concedidos).
 */
async function abrirApp({ limpiar = true, esperarApp = true } = {}) {
  conectarPuertos();
  const driver = await remote({
    hostname: '127.0.0.1',
    port: PUERTO_APPIUM,
    path: '/',
    logLevel: 'error',
    // Varios elementos pueden coincidir (por ejemplo, la lista de tareas): se usa el primero.
    strictSelectors: false,
    connectionRetryTimeout: 240_000,
    capabilities: {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:udid': DISPOSITIVO,
      'appium:app': RUTA_APK,
      'appium:appPackage': PAQUETE,
      'appium:appActivity': '.MainActivity',
      'appium:noReset': !limpiar,
      'appium:autoGrantPermissions': false,
      // Descarga el ChromeDriver que corresponde a la versión del WebView de cada emulador.
      'appium:chromedriverAutodownload': true,
      'appium:ensureWebviewsHavePages': true,
      // Las capturas se toman de la pantalla completa (incluye diálogos del sistema y la cámara).
      'appium:nativeWebScreenshot': true,
      'appium:newCommandTimeout': 240,
      'appium:adbExecTimeout': 60_000,
      'appium:uiautomator2ServerInstallTimeout': 120_000,
    },
  });
  await irAWeb(driver);
  if (esperarApp) await driver.$('ion-app').waitForExist({ timeout: 30_000 });
  return driver;
}

async function irAWeb(driver, espera = 40_000) {
  await driver.waitUntil(
    async () => (await driver.getContexts()).some(c => (typeof c === 'string' ? c : c.id) === CONTEXTO_WEB),
    { timeout: espera, timeoutMsg: 'El WebView de la app no apareció' },
  );
  await driver.switchContext(CONTEXTO_WEB);
}

async function irANativo(driver) {
  await driver.switchContext('NATIVE_APP');
}

async function esperar(driver, selector, timeout = 20_000) {
  const elemento = await driver.$(selector);
  await elemento.waitForExist({ timeout });
  // En pantallas apaisadas (tablet) el elemento puede quedar fuera de la vista: se desplaza hasta él.
  await driver.execute(el => el.scrollIntoView({ block: 'center' }), elemento).catch(() => undefined);
  await elemento.waitForDisplayed({ timeout: 10_000 });
  return elemento;
}

async function tocar(driver, selector) {
  const elemento = await esperar(driver, selector);
  await elemento.click();
}

async function escribir(driver, selector, texto) {
  const elemento = await esperar(driver, selector);
  await elemento.setValue(texto);
}

async function esperarUrl(driver, fragmento, timeout = 20_000) {
  await driver.waitUntil(async () => (await driver.getUrl()).includes(fragmento), {
    timeout,
    timeoutMsg: `La app no llegó a ${fragmento}`,
  });
}

/**
 * Cambia la ubicación del GPS del emulador con "adb emu geo fix" (primero longitud, luego latitud)
 * y vuelve a poner la app en primer plano.
 */
async function fijarGps(driver, { latitude, longitude }) {
  execFileSync(rutaAdb(), ['-s', DISPOSITIVO, 'emu', 'geo', 'fix', String(longitude), String(latitude)], { stdio: 'ignore' });
  await driver.activateApp(PAQUETE);
  await irAWeb(driver);
}

/** Correo único para cada prueba, así se puede repetir sin "cuenta ya existe". */
function correoUnico(nombre = 'prueba') {
  return `${nombre}.${Date.now()}.${Math.floor(Math.random() * 1e4)}@correo.cl`;
}

async function crearCuenta(driver, nombre = 'Nicoll') {
  const correo = correoUnico(nombre.toLowerCase());
  await esperarUrl(driver, '/login');
  await tocar(driver, 'ion-segment-button[value="registrar"]');
  await escribir(driver, 'ion-input[name="nombre"] input', nombre);
  await escribir(driver, 'ion-input[name="correo"] input', correo);
  await escribir(driver, 'ion-input[name="contrasena"] input', CONTRASENA);
  await tocar(driver, 'ion-button[data-prueba="enviar-login"]');
  await esperarUrl(driver, '/home', 30_000);
  return correo;
}

/** Hace clic en un botón de una alerta de Ionic según su texto. */
async function responderAlerta(driver, texto, timeout = 30_000) {
  await driver.waitUntil(
    () =>
      driver.execute(t => {
        const boton = [...document.querySelectorAll('ion-alert button')].find(b => b.textContent.trim() === t);
        boton?.click();
        return !!boton;
      }, texto),
    { timeout, timeoutMsg: `No apareció la alerta con el botón "${texto}"` },
  );
}

/**
 * Cierra los avisos del sistema que a veces aparecen en emuladores lentos
 * ("X no responde"): se elige "Esperar" para que no tapen la app.
 */
async function cerrarDialogosSistema(driver) {
  const esperarBoton = await driver.$('//*[@resource-id="android:id/aerr_wait"]');
  if (await esperarBoton.isExisting().catch(() => false)) {
    await esperarBoton.click().catch(() => undefined);
    return true;
  }
  return false;
}

/**
 * Responde el diálogo de permisos de Android (es nativo, no está en el WebView).
 * Devuelve false si el diálogo no apareció.
 */
async function responderPermiso(driver, respuesta = 'permitir', timeout = 15_000, nombreCaptura = null) {
  await irANativo(driver);
  const xpath =
    respuesta === 'permitir'
      ? '//*[contains(@resource-id,"permission_allow_foreground_only_button") or contains(@resource-id,"permission_allow_button")]'
      : '//*[contains(@resource-id,"permission_deny_button") or contains(@resource-id,"permission_deny_and_dont_ask_again_button")]';
  let aparecio = false;
  const limite = Date.now() + timeout;
  while (Date.now() < limite) {
    await cerrarDialogosSistema(driver);
    const boton = await driver.$(xpath);
    if (await boton.isDisplayed().catch(() => false)) {
      if (nombreCaptura) await capturar(driver, nombreCaptura);
      await boton.click();
      aparecio = true;
      break;
    }
    await new Promise(r => setTimeout(r, 700));
  }
  await irAWeb(driver);
  return aparecio;
}

/** Mensajes de los avisos (ion-toast) que están en pantalla. */
async function avisos(driver) {
  return driver.execute(() => [...document.querySelectorAll('ion-toast')].map(t => String(t.message ?? '')));
}

async function esperarAviso(driver, fragmento, timeout = 20_000) {
  let ultimos = [];
  await driver.waitUntil(
    async () => {
      ultimos = await avisos(driver);
      return ultimos.some(m => m.includes(fragmento));
    },
    { timeout, timeoutMsg: `No apareció el aviso "${fragmento}". Avisos: ${JSON.stringify(ultimos)}` },
  );
}

/** Ejecuta un comando de adb shell en el emulador (requiere Appium con --relaxed-security). */
function shell(driver, comando, ...argumentos) {
  return driver.execute('mobile: shell', { command: comando, args: argumentos, timeout: 30_000 });
}

async function escribirTarea(driver, titulo) {
  await escribir(driver, 'app-home ion-input[name="titulo"] input', titulo);
}

async function guardarTarea(driver) {
  await tocar(driver, 'app-home .boton-principal');
}

/** Activa o desactiva el interruptor "Registrar mi ubicación" del formulario. */
async function registrarUbicacion(driver, activo) {
  const interruptor = await esperar(driver, 'ion-toggle[data-prueba="interruptor-ubicacion"]');
  const actual = await driver.execute(el => el.checked === true, interruptor);
  if (actual !== activo) await interruptor.click();
}

async function primeraTarea(driver) {
  return esperar(driver, 'app-home ion-item.tarea');
}

const CARPETA_CAPTURAS = join(__dirname, '..', 'reportes', 'capturas');

/** Guarda una captura de la pantalla del emulador en reportes/capturas (sirve como evidencia y para depurar). */
async function capturar(driver, nombre) {
  if (!driver) return;
  mkdirSync(CARPETA_CAPTURAS, { recursive: true });
  const prefijo = `android${process.env.VERSION_ANDROID ?? ''}-${process.env.NOMBRE_DISPOSITIVO ?? DISPOSITIVO}`;
  await driver.saveScreenshot(join(CARPETA_CAPTURAS, `${prefijo}-${nombre}.png`)).catch(() => undefined);
}

async function cerrar(driver, nombre) {
  if (!driver) return;
  if (nombre) await capturar(driver, `fin-${nombre}`);
  await driver.deleteSession().catch(() => undefined);
}

module.exports = {
  abrirApp,
  avisos,
  capturar,
  cerrar,
  cerrarDialogosSistema,
  correoUnico,
  crearCuenta,
  escribir,
  escribirTarea,
  fijarGps,
  esperar,
  esperarAviso,
  esperarUrl,
  guardarTarea,
  irANativo,
  irAWeb,
  primeraTarea,
  registrarUbicacion,
  responderAlerta,
  responderPermiso,
  shell,
  tocar,
};
