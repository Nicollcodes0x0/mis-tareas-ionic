/**
 * Compila la app web, la copia al proyecto Android y genera el APK de depuración
 * que usan las pruebas de Appium (android/app/build/outputs/apk/debug/app-debug.apk).
 *
 *   npm run android:apk
 */
import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const ejecutar = (comando, opciones = {}) => {
  console.log(`\n> ${comando}`);
  execSync(comando, { stdio: 'inherit', ...opciones });
};

if (!existsSync('android')) {
  console.error('No existe la carpeta android. Ejecuta primero: npx cap add android y node scripts/configurar-android.mjs');
  process.exit(1);
}

// Gradle necesita Java: si no está configurado, se usa el que trae Android Studio.
const entorno = { ...process.env };
if (!entorno.JAVA_HOME) {
  const candidatos = [
    'C:\\Program Files\\Android\\Android Studio\\jbr',
    '/Applications/Android Studio.app/Contents/jbr/Contents/Home',
    '/opt/android-studio/jbr',
  ];
  const java = candidatos.find(ruta => existsSync(ruta));
  if (java) {
    entorno.JAVA_HOME = java;
    console.log(`Usando el Java de Android Studio: ${java}`);
  }
}

ejecutar('npx ng build');
ejecutar('npx cap sync android');
ejecutar(process.platform === 'win32' ? 'gradlew.bat assembleDebug' : './gradlew assembleDebug', { cwd: 'android', env: entorno });

const apk = join('android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
console.log(existsSync(apk) ? `\nAPK listo: ${apk}` : '\nNo se encontró el APK. Revisa los errores de Gradle.');
