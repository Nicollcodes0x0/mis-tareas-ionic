/**
 * Inicia en una sola terminal los dos servidores de desarrollo:
 * json-server (sincronización, puerto 3000) y el emulador de Firebase Authentication (puerto 9099).
 *
 *   npm run servidores
 */
import { spawn } from 'node:child_process';

const servicios = [
  { nombre: 'api', color: 36, comando: ['json-server', 'db.json', '--port', '3000'] },
  { nombre: 'firebase', color: 35, comando: ['firebase', 'emulators:start', '--only', 'auth', '--project', 'demo-mis-tareas'] },
];

const procesos = servicios.map(({ nombre, color, comando }) => {
  const proceso = spawn(process.platform === 'win32' ? 'npx.cmd' : 'npx', comando, {
    shell: process.platform === 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const prefijo = `\x1b[${color}m[${nombre}]\x1b[0m`;
  const escribir = datos =>
    datos
      .toString()
      .split('\n')
      .filter(linea => linea.trim())
      .forEach(linea => console.log(`${prefijo} ${linea}`));
  proceso.stdout.on('data', escribir);
  proceso.stderr.on('data', escribir);
  proceso.on('exit', codigo => console.log(`${prefijo} terminó (código ${codigo})`));
  return proceso;
});

const detener = () => {
  procesos.forEach(p => p.kill());
  process.exit(0);
};
process.on('SIGINT', detener);
process.on('SIGTERM', detener);
console.log('Servidores iniciando: json-server en http://localhost:3000 y Firebase Auth en http://localhost:9099 (Ctrl + C para detener)');
