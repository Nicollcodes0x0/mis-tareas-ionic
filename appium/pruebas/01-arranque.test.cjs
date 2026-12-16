/**
 * Arranque y compatibilidad: la app se instala, abre y funciona en la versión de Android del emulador.
 */
const { abrirApp, capturar, cerrar, crearCuenta, esperar, esperarUrl, irAWeb, shell } = require('../ayudantes.cjs');
const { PAQUETE } = require('../configuracion.cjs');

describe('Arranque de la app en el emulador', () => {
  let driver;
  beforeAll(async () => {
    driver = await abrirApp();
  });
  afterAll(() => cerrar(driver, 'arranque'));

  test('sin sesión, abre la pantalla de inicio de sesión', async () => {
    await esperarUrl(driver, '/login');
    await esperar(driver, 'ion-input[name="correo"]');
    await capturar(driver, '01-inicio-sesion');
  });

  test('el arranque en frío tarda menos de 5 segundos', async () => {
    await shell(driver, 'am', 'force-stop', PAQUETE);
    const salida = await shell(driver, 'am', 'start', '-W', '-n', `${PAQUETE}/.MainActivity`);
    const tiempo = Number(/TotalTime:\s*(\d+)/.exec(salida)?.[1]);
    console.log(`Arranque en frío: ${tiempo} ms`);
    expect(tiempo).toBeGreaterThan(0);
    expect(tiempo).toBeLessThan(5000);
  });

  test('la página Diagnóstico reconoce el emulador y su versión de Android', async () => {
    await irAWeb(driver);
    await crearCuenta(driver, 'Arranque');
    await driver.url('https://localhost/diagnostico');
    await esperar(driver, '[data-prueba="tipo-dispositivo"]');
    const tipo = await driver.$('[data-prueba="tipo-dispositivo"]').getText();
    const sistema = await driver.$('[data-prueba="sistema"]').getText();
    const version = await shell(driver, 'getprop', 'ro.build.version.release');
    console.log(`Diagnóstico: ${tipo} · ${sistema}`);
    await capturar(driver, '02-diagnostico');
    expect(tipo).toBe('Emulador');
    expect(sistema).toContain(`Android ${version.trim()}`);
  });

  test('la app mide su arranque y no tuvo bloqueos graves de la pantalla', async () => {
    const resumen = await driver.execute(() => window.__misTareas.rendimiento());
    console.log('Rendimiento:', JSON.stringify(resumen));
    expect(resumen.arranqueMs).toBeLessThan(8000);
    expect(resumen.tareaLargaMaximaMs).toBeLessThan(1000);
  });
});
