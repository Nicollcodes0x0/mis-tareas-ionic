/**
 * Cámara: permiso de cámara, apertura de la app de cámara del sistema
 * y comportamiento al cancelar o capturar la foto (escena virtual del emulador).
 */
const {
  abrirApp, avisos, capturar, cerrar, crearCuenta, irANativo, irAWeb, registrarUbicacion, responderAlerta, responderPermiso, tocar,
} = require('../ayudantes.cjs');
const { PAQUETE } = require('../configuracion.cjs');

describe('Cámara en el emulador', () => {
  let driver;
  beforeAll(async () => {
    driver = await abrirApp();
    await crearCuenta(driver, 'Camara');
    await registrarUbicacion(driver, false);
  });
  afterAll(() => cerrar(driver, 'camara'));

  test('pide el permiso de cámara y abre la cámara del sistema', async () => {
    await tocar(driver, 'ion-button[data-prueba="tomar-foto"]');
    await responderAlerta(driver, 'Continuar');
    expect(await responderPermiso(driver, 'permitir')).toBe(true);

    await irANativo(driver);
    await driver.waitUntil(async () => (await driver.getCurrentPackage()) !== PAQUETE, {
      timeout: 20_000,
      timeoutMsg: 'No se abrió la aplicación de cámara',
    });
    console.log(`Cámara abierta: ${await driver.getCurrentPackage()}`);
    await capturar(driver, '09-camara-abierta');
  });

  test('intenta capturar con la escena virtual; si no, al cancelar la app vuelve sin errores', async () => {
    // Tecla de cámara (KEYCODE_CAMERA = 27) y botón de confirmar de la app de cámara.
    await driver.pressKeyCode(27).catch(() => undefined);
    const confirmar = await driver.$('android=new UiSelector().resourceIdMatches(".*(done|ok|confirm).*")');
    const capturo = await confirmar.waitForDisplayed({ timeout: 8000 }).then(() => true, () => false);
    if (capturo) await confirmar.click();
    else await driver.back();

    await driver.waitUntil(async () => (await driver.getCurrentPackage()) === PAQUETE, { timeout: 20_000 });
    await irAWeb(driver);
    const mensajes = await avisos(driver);
    expect(mensajes.some(m => /No se pudo usar la cámara/.test(m))).toBe(false);

    if (capturo) {
      const foto = await driver.$('app-selector-imagen .vista-previa img');
      await foto.waitForExist({ timeout: 15_000 });
      expect(await foto.getAttribute('src')).toMatch(/^data:image\/jpeg;base64,/);
      console.log('Foto capturada con la cámara del emulador.');
      await capturar(driver, '10-foto-adjunta');
    } else {
      console.log('La cámara se cerró sin foto: la app lo trató como cancelación, sin error.');
    }
  });
});
