/**
 * Pruebas de seguridad en el emulador (auditoría automatizada):
 * datos cifrados en el almacenamiento real de Android, copias de seguridad desactivadas,
 * inyección de código y acceso a páginas privadas sin sesión.
 */
const { abrirApp, capturar, cerrar, crearCuenta, esperar, esperarUrl, escribirTarea, guardarTarea, registrarUbicacion, shell, tocar } = require('../ayudantes.cjs');
const { PAQUETE } = require('../configuracion.cjs');

describe('Seguridad de la app en el emulador', () => {
  let driver;
  beforeAll(async () => {
    driver = await abrirApp();
    await crearCuenta(driver, 'Seguridad');
    await registrarUbicacion(driver, false);
  });
  afterAll(() => cerrar(driver, 'seguridad'));

  test('las tareas se guardan cifradas en SharedPreferences (no se leen con acceso al dispositivo)', async () => {
    await escribirTarea(driver, 'Clave del banco 1234');
    await guardarTarea(driver);
    await esperar(driver, 'app-home ion-item.tarea');
    await new Promise(r => setTimeout(r, 1500));

    const archivo = await shell(driver, 'run-as', PAQUETE, 'cat', 'shared_prefs/CapacitorStorage.xml');
    expect(archivo).toContain('enc:v1:');
    expect(archivo).not.toContain('Clave del banco');
  });

  test('las copias de seguridad están desactivadas (allowBackup=false)', async () => {
    const paquete = await shell(driver, 'dumpsys', 'package', PAQUETE);
    const banderas = /pkgFlags=\[([^\]]*)\]/.exec(paquete)?.[1] ?? '';
    expect(banderas).not.toContain('ALLOW_BACKUP');
  });

  test('un título con código HTML se muestra como texto y no se ejecuta', async () => {
    await escribirTarea(driver, '<img src=x onerror="document.title=\'hackeado\'">Pan');
    await guardarTarea(driver);
    await driver.waitUntil(async () =>
      driver.execute(() => [...document.querySelectorAll('app-home ion-item.tarea')].some(t => t.textContent.includes('Pan'))),
    );
    await capturar(driver, '12-codigo-malicioso-como-texto');
    expect(await driver.getTitle()).not.toBe('hackeado');
    expect(await driver.$$('app-home ion-item.tarea img[src="x"]').length).toBe(0);
  });

  test('al cerrar la sesión, las páginas privadas ya no se pueden abrir', async () => {
    await tocar(driver, 'ion-menu-button');
    await tocar(driver, 'ion-menu .menu-item.salir');
    await esperarUrl(driver, '/login');
    await driver.url('https://localhost/home');
    await esperarUrl(driver, '/login');
    await driver.url('https://localhost/diagnostico');
    await esperarUrl(driver, '/login');
  });
});
