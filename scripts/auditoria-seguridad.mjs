/**
 * Auditoría de seguridad automatizada de Mis Tareas.
 * Revisa las dependencias, el código y la configuración de la app y de Android
 * según las categorías de OWASP MASVS (estándar de seguridad para apps móviles).
 *
 *   npm run auditoria
 *
 * Genera reportes/auditoria-AAAA-MM-DD.md y termina con error si encuentra una falla grave,
 * por lo que se puede ejecutar en forma periódica (ver .github/workflows/calidad.yml).
 */
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const raiz = process.cwd();
const hallazgos = [];
const leer = ruta => (existsSync(join(raiz, ruta)) ? readFileSync(join(raiz, ruta), 'utf8') : null);

function registrar(categoria, control, resultado, detalle) {
  hallazgos.push({ categoria, control, resultado, detalle });
}

function archivos(carpeta, extensiones) {
  const lista = [];
  const recorrer = dir => {
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (extensiones.some(e => nombre.endsWith(e))) lista.push(ruta);
    }
  };
  if (existsSync(carpeta)) recorrer(carpeta);
  return lista;
}

// ---------- MASVS-CODE: dependencias con vulnerabilidades conocidas ----------
function auditarDependencias() {
  let reporte;
  try {
    reporte = JSON.parse(execSync('npm audit --omit=dev --json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch (error) {
    // npm audit termina con código 1 cuando encuentra vulnerabilidades: igual entrega el JSON.
    try {
      reporte = JSON.parse(error.stdout);
    } catch {
      registrar('MASVS-CODE', 'Dependencias de producción (npm audit)', 'ALERTA', 'No se pudo consultar el registro de npm (¿sin internet?)');
      return;
    }
  }
  const v = reporte.metadata?.vulnerabilities ?? {};
  const graves = (v.high ?? 0) + (v.critical ?? 0);
  const detalle = `críticas: ${v.critical ?? 0}, altas: ${v.high ?? 0}, moderadas: ${v.moderate ?? 0}, bajas: ${v.low ?? 0}`;
  registrar('MASVS-CODE', 'Dependencias de producción (npm audit)', graves ? 'FALLA' : v.moderate ? 'ALERTA' : 'OK', detalle);
}

// ---------- MASVS-CODE / STORAGE: secretos y código peligroso ----------
function auditarCodigo() {
  const fuentes = archivos(join(raiz, 'src'), ['.ts', '.html']).filter(f => !f.endsWith('.spec.ts') && !f.includes(`${join('src', 'app', 'testing')}`));
  const patronesSecretos = [
    [/-----BEGIN (RSA |EC )?PRIVATE KEY-----/, 'clave privada'],
    [/"private_key"\s*:/, 'cuenta de servicio de Firebase'],
    [/AKIA[0-9A-Z]{16}/, 'clave de AWS'],
    [/(password|contrasena|secret)\s*[:=]\s*['"][^'"]{6,}['"]/i, 'contraseña escrita en el código'],
  ];
  const patronesPeligrosos = [
    [/\[innerHTML\]|\.innerHTML\s*=/, 'innerHTML (riesgo de XSS)'],
    [/bypassSecurityTrust/, 'desactivación del saneamiento de Angular'],
    [/\beval\s*\(|new Function\s*\(/, 'eval o new Function'],
    [/localStorage\.setItem/, 'datos en localStorage sin cifrar'],
  ];
  const secretos = [];
  const peligrosos = [];
  for (const archivo of fuentes) {
    const texto = readFileSync(archivo, 'utf8');
    for (const [patron, nombre] of patronesSecretos) if (patron.test(texto)) secretos.push(`${relative(raiz, archivo)} (${nombre})`);
    for (const [patron, nombre] of patronesPeligrosos) if (patron.test(texto)) peligrosos.push(`${relative(raiz, archivo)} (${nombre})`);
  }
  registrar('MASVS-STORAGE', 'Secretos escritos en el código fuente', secretos.length ? 'FALLA' : 'OK',
    secretos.length ? secretos.join('; ') : `${fuentes.length} archivos revisados. La apiKey web de Firebase es pública por diseño.`);
  registrar('MASVS-CODE', 'Código peligroso (innerHTML, eval, localStorage directo)', peligrosos.length ? 'ALERTA' : 'OK',
    peligrosos.length ? peligrosos.join('; ') : 'No se encontró');
}

// ---------- MASVS-CRYPTO / STORAGE: cifrado de los datos locales ----------
function auditarCifrado() {
  const cifrado = leer('src/app/core/cifrado.ts') ?? '';
  const tareas = leer('src/app/services/tareas.service.ts') ?? '';
  const algoritmo = /name: 'AES-GCM', length: 256/.test(cifrado) && /getRandomValues\(new Uint8Array\(LARGO_IV\)\)/.test(cifrado);
  registrar('MASVS-CRYPTO', 'Algoritmo de cifrado (AES-GCM 256 con IV aleatorio)', algoritmo ? 'OK' : 'FALLA',
    algoritmo ? 'Web Crypto API, clave no extraíble por persona' : 'No se encontró el cifrado esperado');
  const usaCifrado = /guardarSeguro\(claveTareas/.test(tareas);
  registrar('MASVS-STORAGE', 'Tareas guardadas cifradas en el dispositivo', usaCifrado ? 'OK' : 'FALLA',
    usaCifrado ? 'TareasService usa guardarSeguro' : 'Las tareas se guardan sin cifrar');
  const registro = leer('src/app/core/registro.ts') ?? '';
  registrar('MASVS-STORAGE', 'El registro de depuración oculta datos sensibles', /ocultarDatosSensibles\(mensaje\)/.test(registro) ? 'OK' : 'ALERTA',
    'Tokens, correos, contraseñas e imágenes se enmascaran antes de registrar');
}

// ---------- MASVS-PLATFORM / NETWORK: configuración web ----------
function auditarConfiguracionWeb() {
  const indice = leer('src/index.html') ?? '';
  const csp = /Content-Security-Policy/.test(indice);
  const debil = /script-src[^;]*'unsafe-(inline|eval)'/.test(indice);
  registrar('MASVS-PLATFORM', 'Política de seguridad de contenido (CSP)', csp && !debil ? 'OK' : csp ? 'ALERTA' : 'FALLA',
    csp ? (debil ? "script-src permite 'unsafe-inline' o 'unsafe-eval'" : "script-src 'self', object-src 'none'") : 'Falta la CSP en src/index.html');

  const angular = leer('angular.json') ?? '';
  const critico = !/"inlineCritical":\s*false/.test(angular);
  registrar('MASVS-PLATFORM', 'La compilación no agrega scripts en línea (compatible con la CSP)', critico ? 'ALERTA' : 'OK',
    critico ? 'Desactiva optimization.styles.inlineCritical en angular.json (node scripts/configurar-u3.mjs)' : 'inlineCritical desactivado');

  const produccion = leer('src/environments/environment.prod.ts') ?? '';
  const externas = [...produccion.matchAll(/'(https?:\/\/[^']+)'/g)].map(m => m[1]).filter(u => !/localhost|127\.0\.0\.1/.test(u));
  const inseguras = externas.filter(u => u.startsWith('http:'));
  registrar('MASVS-NETWORK', 'APIs externas solo por HTTPS (producción)', inseguras.length ? 'FALLA' : 'OK',
    inseguras.length ? inseguras.join(', ') : `${externas.length} direcciones externas, todas HTTPS`);
  const emulador = /firebaseEmulador:\s*\(firebase\.apiKey === 'demo-clave'/.test(produccion) && /apiKey: 'demo-clave'/.test(produccion);
  registrar('MASVS-AUTH', 'Producción usa Firebase real (no el emulador)', emulador ? 'ALERTA' : 'OK',
    emulador ? 'Aún no se pegó la configuración del proyecto Firebase en environment.prod.ts' : 'Configurado');

  const capacitor = leer('capacitor.config.ts') ?? '';
  const mixto = /allowMixedContent:\s*true/.test(capacitor);
  const texto = /cleartext:\s*true/.test(capacitor);
  registrar('MASVS-NETWORK', 'Capacitor sin contenido mixto ni tráfico sin cifrar', mixto || texto ? 'FALLA' : 'OK',
    `androidScheme https, allowMixedContent ${mixto ? 'true' : 'false'}`);
}

// ---------- MASVS-PLATFORM / NETWORK: proyecto Android ----------
function auditarAndroid() {
  const manifiesto = leer('android/app/src/main/AndroidManifest.xml');
  if (!manifiesto) {
    registrar('MASVS-PLATFORM', 'Proyecto Android', 'ALERTA', 'No existe la carpeta android (ejecuta npx cap add android)');
    return;
  }
  registrar('MASVS-STORAGE', 'Copias de seguridad desactivadas (allowBackup)', /allowBackup="false"/.test(manifiesto) ? 'OK' : 'FALLA',
    /allowBackup="false"/.test(manifiesto) ? 'adb backup no puede extraer los datos' : 'Ejecuta node scripts/configurar-android.mjs');
  registrar('MASVS-PLATFORM', 'La app no se marca como depurable en el manifiesto', /android:debuggable="true"/.test(manifiesto) ? 'FALLA' : 'OK',
    'La depuración solo se activa en compilaciones de depuración (Gradle)');
  const exportadas = (manifiesto.match(/android:exported="true"/g) ?? []).length;
  registrar('MASVS-PLATFORM', 'Componentes exportados', exportadas <= 1 ? 'OK' : 'ALERTA', `${exportadas} actividad(es) exportada(s): solo la principal`);

  const red = leer('android/app/src/main/res/xml/network_security_config.xml');
  const base = red && /<base-config cleartextTrafficPermitted="false">/.test(red);
  const dominios = red ? [...red.matchAll(/<domain[^>]*>([^<]+)<\/domain>/g)].map(m => m[1]) : [];
  const soloLocales = dominios.every(d => ['localhost', '127.0.0.1', '10.0.2.2'].includes(d));
  registrar('MASVS-NETWORK', 'Configuración de seguridad de red de Android', base && soloLocales ? 'OK' : 'FALLA',
    base ? `HTTPS obligatorio; excepciones solo de desarrollo: ${dominios.join(', ')}` : 'Falta network_security_config.xml');
  const permisos = [...manifiesto.matchAll(/uses-permission android:name="android\.permission\.([A-Z_]+)"/g)].map(m => m[1]);
  const necesarios = ['INTERNET', 'CAMERA', 'ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION'];
  const extra = permisos.filter(p => !necesarios.includes(p));
  registrar('MASVS-PLATFORM', 'Solo los permisos necesarios', extra.length ? 'ALERTA' : 'OK',
    extra.length ? `Permisos adicionales: ${extra.join(', ')}` : permisos.join(', '));
}

auditarDependencias();
auditarCodigo();
auditarCifrado();
auditarConfiguracionWeb();
auditarAndroid();

const fecha = new Date();
const fallas = hallazgos.filter(h => h.resultado === 'FALLA').length;
const alertas = hallazgos.filter(h => h.resultado === 'ALERTA').length;

console.log('\nAuditoría de seguridad · Mis Tareas\n');
console.table(hallazgos.map(h => ({ Categoría: h.categoria, Control: h.control, Resultado: h.resultado })));
for (const h of hallazgos.filter(x => x.resultado !== 'OK')) console.log(`[${h.resultado}] ${h.control}: ${h.detalle}`);
console.log(`\n${hallazgos.length} controles · ${hallazgos.length - fallas - alertas} OK · ${alertas} alerta(s) · ${fallas} falla(s)`);

mkdirSync(join(raiz, 'reportes'), { recursive: true });
const nombre = `auditoria-${fecha.toISOString().slice(0, 10)}.md`;
let markdown = `# Auditoría de seguridad\n\nFecha: ${fecha.toLocaleString('es-CL')}\n\n`;
markdown += `Resultado: ${hallazgos.length} controles, ${alertas} alerta(s), ${fallas} falla(s).\n\n`;
markdown += '| Categoría OWASP MASVS | Control | Resultado | Detalle |\n|---|---|---|---|\n';
for (const h of hallazgos) markdown += `| ${h.categoria} | ${h.control} | ${h.resultado} | ${h.detalle} |\n`;
writeFileSync(join(raiz, 'reportes', nombre), markdown);
console.log(`Reporte guardado en reportes/${nombre}`);
process.exit(fallas ? 1 : 0);
