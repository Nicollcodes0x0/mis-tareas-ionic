/**
 * Compatibilidad entre versiones de Android: Angular 22 necesita un WebView 107 o superior.
 * En un emulador con un WebView antiguo (por ejemplo, Android 11 de fábrica), la app debe mostrar
 * un aviso claro en vez de quedar en blanco. En uno actual, la app debe abrir normalmente.
 */
const { abrirApp, capturar, cerrar, shell } = require('../ayudantes.cjs');

const VERSION_MINIMA = 107;

async function versionWebView(driver) {
  for (const paquete of ['com.google.android.webview', 'com.android.webview']) {
    const salida = await shell(driver, 'dumpsys', 'package', paquete).catch(() => '');
    const version = /versionName=(\d+)/.exec(salida)?.[1];
    if (version) return Number(version);
  }
  return null;
}

describe('Compatibilidad con la versión del WebView', () => {
  let driver;
  beforeAll(async () => {
    driver = await abrirApp({ esperarApp: false });
  });
  afterAll(() => cerrar(driver));

  test('la app abre normalmente o avisa que hay que actualizar el WebView', async () => {
    const version = await versionWebView(driver);
    console.log(`WebView del emulador: ${version}`);
    expect(version).not.toBeNull();
    await new Promise(r => setTimeout(r, 4000));
    const texto = await driver.execute(() => document.body.innerText);
    await capturar(driver, '00-compatibilidad');

    if (version < VERSION_MINIMA) {
      expect(texto).toContain('Actualiza Android System WebView');
      expect(texto).toContain(String(version));
    } else {
      expect(texto).not.toContain('Actualiza Android System WebView');
      expect(await driver.$('ion-app').isExisting()).toBe(true);
    }
  });
});
