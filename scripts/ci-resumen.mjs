/**
 * Arma el resumen (README.md de la rama "resultados") con lo que dejó cada emulador en GitHub Actions.
 * Uso: node scripts/ci-resumen.mjs <carpeta con resultados-*>
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const carpeta = process.argv[2] ?? 'resultados';
const leerJson = ruta => (existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : null);
const filas = [];
const detalles = [];

const compilacion = join(carpeta, 'resultados-00-compilacion');
if (existsSync(join(compilacion, 'compilar.log'))) {
  const lineas = readFileSync(join(compilacion, 'compilar.log'), 'utf8').replace(/\u001b\[[0-9;]*m/g, '').split('\n');
  const errores = lineas.filter(l => /error|failed|FAILURE|What went wrong/i.test(l)).slice(0, 25);
  detalles.push('\n## Compilación\n', '```', ...(errores.length ? errores : ['Sin errores']), '```');
  detalles.push('\nÚltimas líneas:\n', '```', ...lineas.slice(-25), '```');
}
for (const archivo of (existsSync(compilacion) ? readdirSync(compilacion) : []).filter(n => n.startsWith('auditoria-') && n.endsWith('.md'))) {
  detalles.push(`\nAuditoría: [${archivo}](resultados-00-compilacion/${archivo})`);
}

// Cada suite corre en su propio emulador: se agrupan los resultados por dispositivo.
const grupos = new Map();
for (const nombre of readdirSync(carpeta).filter(n => n.startsWith('resultados-api')).sort()) {
  const base = join(carpeta, nombre);
  const dispositivo = leerJson(join(base, 'dispositivo.json')) ?? {};
  const clave = `${String(dispositivo.api ?? '0').padStart(3, '0')}-${dispositivo.perfil ?? nombre}`;
  if (!grupos.has(clave)) grupos.set(clave, { dispositivo, suites: [] });
  grupos.get(clave).suites.push({ nombre, base, pruebas: leerJson(join(base, 'appium.json')) });
}

for (const [, { dispositivo, suites }] of [...grupos].sort()) {
  const etiqueta = `Android ${dispositivo.android ?? '?'} (API ${dispositivo.api ?? '?'}) · ${dispositivo.perfil ?? '?'}`;
  const sumar = campo => suites.reduce((total, s) => total + (s.pruebas?.[campo] ?? 0), 0);
  filas.push(
    `| ${etiqueta} | ${dispositivo.webview ?? '—'} | ${dispositivo.pantalla ?? '—'} | ${sumar('numPassedTests')} | ${sumar('numFailedTests')} | ${sumar('numTotalTests')} |`,
  );
  detalles.push(`\n## ${etiqueta}\n`);
  for (const { nombre, base, pruebas } of suites) {
    if (!pruebas) detalles.push(`\n### ${nombre}\n\nSin resultados (el emulador no alcanzó a ejecutar las pruebas).`);
    for (const suite of pruebas?.testResults ?? []) {
      detalles.push(`\n### ${suite.name.split(/[\\/]/).pop()}\n`);
      for (const prueba of suite.assertionResults) {
        const estado = prueba.status === 'passed' ? 'OK' : prueba.status === 'failed' ? 'FALLA' : prueba.status;
        detalles.push(`- ${estado} · ${prueba.title} (${prueba.duration ?? 0} ms)`);
        for (const mensaje of prueba.failureMessages ?? []) {
          detalles.push('```\n' + mensaje.replace(/\u001b\[[0-9;]*m/g, '').split('\n').slice(0, 12).join('\n') + '\n```');
        }
      }
      if (suite.message && !suite.assertionResults.length) detalles.push('```\n' + suite.message.slice(0, 1500) + '\n```');
    }
    const capturas = existsSync(join(base, 'capturas')) ? readdirSync(join(base, 'capturas')) : [];
    if (capturas.length) detalles.push(`\nCapturas: ${capturas.map(c => `[${c}](${nombre}/capturas/${c})`).join(', ')}`);
  }
}

console.log(`# Resultados de las pruebas en emuladores Android

Ejecutadas con Jest + Appium (UiAutomator2) en GitHub Actions. Fecha: ${new Date().toISOString()}

| Emulador | WebView | Pantalla | Aprobadas | Fallidas | Total |
|---|---|---|---|---|---|
${filas.join('\n')}
${detalles.join('\n')}`);
