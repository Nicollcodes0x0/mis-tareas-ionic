/**
 * Ejecuta las pruebas de Appium (Jest) en TODOS los emuladores abiertos, uno tras otro,
 * y genera una matriz de resultados por versión de Android en reportes/matriz-emuladores.md.
 *
 *   npm run test:emuladores
 *   npm run test:emuladores -- --solo emulator-5556
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { listarDispositivos } from './adb.mjs';

const raiz = process.cwd();
const reportes = join(raiz, 'reportes');
mkdirSync(reportes, { recursive: true });

const argumentos = process.argv.slice(2);
const solo = argumentos.includes('--solo') ? argumentos[argumentos.indexOf('--solo') + 1] : null;
const dispositivos = listarDispositivos().filter(d => !solo || d.serial === solo);

if (!dispositivos.length) {
  console.error('No hay emuladores abiertos. Ábrelos en Android Studio > Device Manager y vuelve a intentar.');
  process.exit(1);
}

const resultados = [];
for (const dispositivo of dispositivos) {
  const nombre = `${dispositivo.avd || dispositivo.modelo} (Android ${dispositivo.android}, API ${dispositivo.api})`;
  console.log(`\n══════ Probando en ${nombre} · ${dispositivo.serial} ══════\n`);
  const archivo = join(reportes, `appium-${dispositivo.serial}.json`);
  const inicio = Date.now();
  // webdriverio usa módulos ES: Jest necesita la opción --experimental-vm-modules de Node.
  spawnSync(
    process.execPath,
    [
      '--experimental-vm-modules',
      join(raiz, 'node_modules', 'jest', 'bin', 'jest.js'),
      '--config',
      'appium/jest.config.cjs',
      '--json',
      `--outputFile=${archivo}`,
    ],
    { stdio: 'inherit', env: { ...process.env, DISPOSITIVO: dispositivo.serial, NODE_NO_WARNINGS: '1' } },
  );
  const datos = existsSync(archivo) ? JSON.parse(readFileSync(archivo, 'utf8')) : null;
  resultados.push({
    dispositivo: nombre,
    serial: dispositivo.serial,
    aprobadas: datos?.numPassedTests ?? 0,
    fallidas: datos?.numFailedTests ?? 0,
    total: datos?.numTotalTests ?? 0,
    minutos: ((Date.now() - inicio) / 60000).toFixed(1),
    suites: (datos?.testResults ?? []).map(s => ({
      archivo: s.name.split(/[\\/]/).pop(),
      fallidas: s.assertionResults.filter(a => a.status === 'failed').map(a => a.title),
    })),
  });
}

const fecha = new Date().toLocaleString('es-CL');
let markdown = `# Matriz de pruebas en emuladores\n\nFecha: ${fecha}\n\n`;
markdown += '| Dispositivo | Aprobadas | Fallidas | Total | Minutos |\n|---|---|---|---|---|\n';
for (const r of resultados) markdown += `| ${r.dispositivo} | ${r.aprobadas} | ${r.fallidas} | ${r.total} | ${r.minutos} |\n`;
for (const r of resultados) {
  const conFallas = r.suites.filter(s => s.fallidas.length);
  if (!conFallas.length) continue;
  markdown += `\n## Fallas en ${r.dispositivo}\n\n`;
  for (const s of conFallas) for (const t of s.fallidas) markdown += `- ${s.archivo}: ${t}\n`;
}
writeFileSync(join(reportes, 'matriz-emuladores.md'), markdown);

console.log('\nResumen por emulador:');
console.table(resultados.map(r => ({ Dispositivo: r.dispositivo, Aprobadas: r.aprobadas, Fallidas: r.fallidas, Minutos: r.minutos })));
console.log('Reporte guardado en reportes/matriz-emuladores.md');
process.exit(resultados.some(r => r.fallidas || !r.total) ? 1 : 0);
