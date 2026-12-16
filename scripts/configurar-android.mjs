/**
 * Configura el proyecto nativo de Android después de "npx cap add android".
 * Se puede ejecutar varias veces: solo agrega lo que falta.
 *
 *   node scripts/configurar-android.mjs
 *
 * 1. Declara los permisos de cámara y ubicación en AndroidManifest.xml.
 * 2. Desactiva las copias de seguridad automáticas (android:allowBackup="false"),
 *    para que los datos de la app no se puedan extraer con "adb backup".
 * 3. Agrega una configuración de seguridad de red: todo el tráfico debe ser HTTPS,
 *    salvo localhost, que se usa en desarrollo (json-server y el emulador de Firebase).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const raiz = process.cwd();
const manifiesto = join(raiz, 'android/app/src/main/AndroidManifest.xml');
const configuracionRed = join(raiz, 'android/app/src/main/res/xml/network_security_config.xml');

if (!existsSync(manifiesto)) {
  console.error('No existe la carpeta android. Primero ejecuta: npx cap add android');
  process.exit(1);
}

let xml = readFileSync(manifiesto, 'utf8');
const cambios = [];

const permisos = [
  ['android.permission.CAMERA', 'cámara'],
  ['android.permission.ACCESS_COARSE_LOCATION', 'ubicación aproximada'],
  ['android.permission.ACCESS_FINE_LOCATION', 'ubicación precisa (GPS)'],
];
const caracteristicas = ['android.hardware.camera', 'android.hardware.location.gps'];

for (const [permiso, nombre] of permisos) {
  if (!xml.includes(`"${permiso}"`)) {
    xml = xml.replace('</manifest>', `    <uses-permission android:name="${permiso}" />\n</manifest>`);
    cambios.push(`permiso de ${nombre}`);
  }
}
for (const caracteristica of caracteristicas) {
  if (!xml.includes(`"${caracteristica}"`)) {
    // required="false": la app se puede instalar aunque el dispositivo no tenga cámara o GPS.
    xml = xml.replace(
      '</manifest>',
      `    <uses-feature android:name="${caracteristica}" android:required="false" />\n</manifest>`,
    );
    cambios.push(`característica opcional ${caracteristica}`);
  }
}

if (xml.includes('android:allowBackup="true"')) {
  xml = xml.replace('android:allowBackup="true"', 'android:allowBackup="false"\n        android:fullBackupContent="false"');
  cambios.push('copias de seguridad desactivadas (allowBackup=false)');
}

if (!xml.includes('android:networkSecurityConfig')) {
  xml = xml.replace('<application', '<application\n        android:networkSecurityConfig="@xml/network_security_config"');
  cambios.push('configuración de seguridad de red');
}

writeFileSync(manifiesto, xml);

if (!existsSync(configuracionRed)) {
  mkdirSync(dirname(configuracionRed), { recursive: true });
  writeFileSync(
    configuracionRed,
    `<?xml version="1.0" encoding="utf-8"?>
<!--
  Seguridad de red de Mis Tareas:
  - Por defecto, solo se permiten conexiones cifradas (HTTPS) y certificados del sistema.
  - La única excepción es localhost, usado en desarrollo con "adb reverse" para llegar
    al servidor json-server (3000) y al emulador de Firebase (9099) del computador.
-->
<network-security-config>
    <base-config cleartextTrafficPermitted="false">
        <trust-anchors>
            <certificates src="system" />
        </trust-anchors>
    </base-config>
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">localhost</domain>
        <domain includeSubdomains="false">127.0.0.1</domain>
        <domain includeSubdomains="false">10.0.2.2</domain>
    </domain-config>
</network-security-config>
`,
  );
  cambios.push('archivo res/xml/network_security_config.xml');
}

if (cambios.length) {
  console.log('Proyecto Android configurado:');
  for (const cambio of cambios) console.log(`  - ${cambio}`);
} else {
  console.log('El proyecto Android ya estaba configurado.');
}
console.log('\nSiguiente paso: npm run android (compila, sincroniza y abre Android Studio).');
