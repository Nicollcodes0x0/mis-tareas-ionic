/**
 * Configura el proyecto para la Unidad 3. Se ejecuta una sola vez:
 *
 *   node scripts/configurar-u3.mjs
 *
 * 1. Instala las dependencias nuevas (Firebase, Capacitor Android y Device, Jest, Appium...).
 * 2. Agrega los comandos de npm (servidores, emulador, pruebas en emuladores, auditoría...).
 * 3. Instala el driver UiAutomator2 de Appium para Android.
 */
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const ejecutar = comando => {
  console.log(`\n> ${comando}`);
  execSync(comando, { stdio: 'inherit' });
};

ejecutar(
  'npm install firebase @capacitor/core@^8 @capacitor/android@^8 @capacitor/device@^8 @capacitor/camera@^8 ' +
    '@capacitor/geolocation@^8 @capacitor/preferences@^8 @ionic/pwa-elements @fontsource/quicksand',
);
ejecutar('npm install -D @capacitor/cli@^8 firebase-tools jest webdriverio appium json-server@1.0.0-beta.15');

const paquete = JSON.parse(readFileSync('package.json', 'utf8'));
paquete.version = '3.0.0';
paquete.scripts = {
  ...paquete.scripts,
  'test:unit': 'ng test --no-watch',
  'test:e2e': 'playwright test',
  api: 'json-server db.json --port 3000',
  firebase: 'firebase emulators:start --only auth --project demo-mis-tareas',
  servidores: 'node scripts/servidores.mjs',
  'android:configurar': 'node scripts/configurar-android.mjs',
  android: 'ng build && npx cap sync android && npx cap open android',
  'android:apk': 'node scripts/compilar-apk.mjs',
  emulador: 'node scripts/emulador.mjs',
  'appium:driver': 'appium driver install uiautomator2',
  'test:appium': 'node --experimental-vm-modules node_modules/jest/bin/jest.js --config appium/jest.config.cjs',
  'test:emuladores': 'node scripts/pruebas-emuladores.mjs',
  'test:seguridad':
    'ng test --no-watch --include="src/app/core/{cifrado,registro,http,validacion}.spec.ts" --include="src/app/services/auth.service.spec.ts"',
  auditoria: 'node scripts/auditoria-seguridad.mjs',
};
writeFileSync('package.json', `${JSON.stringify(paquete, null, 2)}\n`);
console.log('\npackage.json: comandos de la Unidad 3 agregados.');

// La optimización de CSS crítico de Angular agrega un script en línea que la política CSP bloquea
// (los estilos quedaban sin cargar en la versión de producción). Se desactiva solo esa opción.
const angular = JSON.parse(readFileSync('angular.json', 'utf8'));
for (const proyecto of Object.values(angular.projects)) {
  const produccion = proyecto.architect?.build?.configurations?.production;
  if (produccion) produccion.optimization = { scripts: true, styles: { minify: true, inlineCritical: false }, fonts: true };
}
writeFileSync('angular.json', `${JSON.stringify(angular, null, 2)}\n`);
console.log('angular.json: estilos compatibles con la política de seguridad de contenido (CSP).');

try {
  ejecutar('npx appium driver install uiautomator2');
} catch {
  console.log('El driver UiAutomator2 ya estaba instalado o no se pudo instalar ahora (puedes usar: npm run appium:driver).');
}

console.log(`
Listo. Siguientes pasos:
  1. npx cap add android
  2. npm run android:configurar
  3. npm run servidores        (deja esta terminal abierta)
  4. npm run android           (abre Android Studio)
`);
