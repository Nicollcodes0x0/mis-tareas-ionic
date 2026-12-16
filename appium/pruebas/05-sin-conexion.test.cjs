/**
 * Sin conexión y sincronización: los cambios quedan en cola sin internet
 * y se envían solos al servidor cuando vuelve la conexión.
 */
const { abrirApp, capturar, cerrar, crearCuenta, esperar, escribirTarea, guardarTarea, registrarUbicacion, shell } = require('../ayudantes.cjs');

async function pendientes(driver) {
  return driver.execute(() => Number(document.querySelector('app-home .badge-nube')?.textContent?.trim() || 0));
}

describe('Funcionamiento sin conexión en el emulador', () => {
  let driver;
  beforeAll(async () => {
    driver = await abrirApp();
    await crearCuenta(driver, 'Offline');
    await registrarUbicacion(driver, false);
  });
  afterAll(async () => {
    if (driver) {
      await shell(driver, 'svc', 'wifi', 'enable').catch(() => undefined);
      await shell(driver, 'svc', 'data', 'enable').catch(() => undefined);
    }
    await cerrar(driver, 'sin-conexion');
  });

  test('sin internet, la tarea se guarda en el dispositivo y queda pendiente', async () => {
    await shell(driver, 'svc', 'wifi', 'disable');
    await shell(driver, 'svc', 'data', 'disable');
    await driver.waitUntil(() => driver.execute(() => !navigator.onLine), { timeout: 20_000 });

    await escribirTarea(driver, 'Creada sin conexión');
    await guardarTarea(driver);
    await esperar(driver, 'app-home ion-item.tarea');
    await driver.waitUntil(async () => (await pendientes(driver)) >= 1, { timeout: 10_000 });
    await capturar(driver, '11-sin-conexion');
  });

  test('al recuperar la conexión, la tarea se sincroniza sola con el servidor', async () => {
    await shell(driver, 'svc', 'wifi', 'enable');
    await shell(driver, 'svc', 'data', 'enable');
    await driver.waitUntil(async () => (await pendientes(driver)) === 0, {
      timeout: 60_000,
      timeoutMsg: 'La tarea no se sincronizó. ¿Está corriendo npm run servidores?',
    });
  });
});
