/**
 * Configuración de Jest para las pruebas en el emulador de Android con Appium.
 * Se ejecutan en serie (un solo emulador por vez) y con tiempos amplios,
 * porque instalar la app y abrir el WebView en un emulador toma varios segundos.
 */
module.exports = {
  rootDir: __dirname,
  testMatch: ['<rootDir>/pruebas/**/*.test.cjs'],
  testEnvironment: 'node',
  testTimeout: 240_000,
  maxWorkers: 1,
  // En emuladores en la nube una prueba puede fallar por lentitud del sistema: se reintenta una vez.
  setupFilesAfterEnv: ['<rootDir>/reintentos.cjs'],
  testSequencer: '<rootDir>/orden.cjs',
  globalSetup: '<rootDir>/inicio-global.cjs',
  globalTeardown: '<rootDir>/fin-global.cjs',
  verbose: true,
};
