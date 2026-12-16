/**
 * Autenticación con Firebase: crear cuenta, cerrar sesión, volver a entrar y rechazo de contraseñas.
 */
const { abrirApp, capturar, cerrar, crearCuenta, escribir, esperar, esperarUrl, irAWeb, tocar } = require('../ayudantes.cjs');
const { CONTRASENA, PAQUETE } = require('../configuracion.cjs');

describe('Autenticación con Firebase en el emulador', () => {
  let driver;
  let correo;
  beforeAll(async () => {
    driver = await abrirApp();
  });
  afterAll(() => cerrar(driver, 'autenticacion'));

  test('no permite crear una cuenta con una contraseña débil', async () => {
    await esperarUrl(driver, '/login');
    await tocar(driver, 'ion-segment-button[value="registrar"]');
    await escribir(driver, 'ion-input[name="nombre"] input', 'Nicoll');
    await escribir(driver, 'ion-input[name="correo"] input', 'debil@correo.cl');
    await escribir(driver, 'ion-input[name="contrasena"] input', 'clave');
    await tocar(driver, 'ion-button[data-prueba="enviar-login"]');
    const error = await esperar(driver, '.error-login');
    await capturar(driver, '03-contrasena-debil');
    expect(await error.getText()).toContain('8 caracteres');
  });

  test('crea una cuenta en Firebase y entra a la lista de tareas', async () => {
    await tocar(driver, 'ion-segment-button[value="ingresar"]');
    correo = await crearCuenta(driver, 'Nicoll');
    await esperar(driver, 'app-home');
  });

  test('la sesión se conserva al cerrar y volver a abrir la app', async () => {
    await driver.terminateApp(PAQUETE);
    await driver.activateApp(PAQUETE);
    await irAWeb(driver);
    await esperarUrl(driver, '/home', 30_000);
  });

  test('rechaza una contraseña incorrecta con un mensaje genérico', async () => {
    await tocar(driver, 'ion-menu-button');
    await tocar(driver, 'ion-menu .menu-item.salir');
    await esperarUrl(driver, '/login');
    await escribir(driver, 'ion-input[name="correo"] input', correo);
    await escribir(driver, 'ion-input[name="contrasena"] input', 'Equivocada99');
    await tocar(driver, 'ion-button[data-prueba="enviar-login"]');
    const error = await esperar(driver, '.error-login');
    await capturar(driver, '04-credenciales-incorrectas');
    expect(await error.getText()).toContain('Correo o contraseña incorrectos');
  });

  test('vuelve a entrar con la contraseña correcta', async () => {
    await escribir(driver, 'ion-input[name="contrasena"] input', CONTRASENA);
    await tocar(driver, 'ion-button[data-prueba="enviar-login"]');
    await esperarUrl(driver, '/home', 30_000);
  });
});
