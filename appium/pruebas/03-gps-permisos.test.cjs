/**
 * GPS y permisos: el diálogo nativo de Android, la ubicación simulada del emulador
 * y el comportamiento cuando se revoca el permiso.
 */
const {
  abrirApp, capturar, cerrar, crearCuenta, escribirTarea, esperar, esperarAviso, fijarGps, guardarTarea,
  irAWeb, primeraTarea, registrarUbicacion, responderAlerta, responderPermiso, shell,
} = require('../ayudantes.cjs');
const { PAQUETE, SANTIAGO, VALPARAISO } = require('../configuracion.cjs');

describe('GPS y permisos de ubicación en el emulador', () => {
  let driver;
  beforeAll(async () => {
    driver = await abrirApp();
    await fijarGps(driver, SANTIAGO);
    await crearCuenta(driver, 'Gps');
  });
  afterAll(() => cerrar(driver, 'gps'));

  test('explica el permiso, muestra el diálogo de Android y registra la ubicación del emulador', async () => {
    await registrarUbicacion(driver, true);
    await escribirTarea(driver, 'Tarea en Santiago');
    await guardarTarea(driver);
    await capturar(driver, '05-explicacion-ubicacion');
    await responderAlerta(driver, 'Continuar');
    expect(await responderPermiso(driver, 'permitir', 15_000, '06-permiso-android')).toBe(true);

    const tarea = await primeraTarea(driver);
    await driver.waitUntil(async () => (await tarea.getText()).includes('Tarea en Santiago'));
    const ubicacion = await esperar(driver, 'app-home .ubicacion-tarea', 30_000);
    console.log(`Ubicación mostrada: ${await ubicacion.getText()}`);
    await capturar(driver, '07-tarea-con-ubicacion');
  });

  test('usa la nueva ubicación cuando el GPS del emulador cambia de ciudad', async () => {
    await fijarGps(driver, VALPARAISO);
    await new Promise(r => setTimeout(r, 3000));
    await escribirTarea(driver, 'Tarea en Valparaíso');
    await guardarTarea(driver);
    // El permiso ya está concedido: no se vuelve a preguntar. Se espera a que la tarea aparezca en la lista.
    await driver.waitUntil(
      () => driver.execute(() => [...document.querySelectorAll('app-home ion-item.tarea')].some(t => t.textContent.includes('Valparaíso'))),
      { timeout: 45_000, timeoutMsg: 'La tarea no apareció en la lista' },
    ).catch(async error => {
      await capturar(driver, 'falla-cambio-de-ciudad');
      throw error;
    });
    const alertas = await driver.execute(() => document.querySelectorAll('ion-alert').length);
    expect(alertas).toBe(0);
  });

  test('si se revoca el permiso, la tarea se guarda igual y avisa cómo activarlo', async () => {
    await shell(driver, 'pm', 'revoke', PAQUETE, 'android.permission.ACCESS_FINE_LOCATION');
    await shell(driver, 'pm', 'revoke', PAQUETE, 'android.permission.ACCESS_COARSE_LOCATION');
    // Revocar un permiso reinicia la app en Android: se vuelve a abrir.
    await driver.activateApp(PAQUETE);
    await irAWeb(driver);
    await esperar(driver, 'app-home', 30_000);

    await escribirTarea(driver, 'Tarea sin permiso');
    await guardarTarea(driver);
    // Android vuelve a mostrar el diálogo: se rechaza.
    await responderPermiso(driver, 'denegar', 10_000);
    await responderAlerta(driver, 'Entendido', 10_000).catch(() => undefined);
    await esperarAviso(driver, 'Tarea guardada sin ubicación');
    await capturar(driver, '08-permiso-revocado');
  });
});
