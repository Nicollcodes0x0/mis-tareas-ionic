/**
 * Configura el proyecto para la Unidad 2. Se ejecuta una sola vez con:
 *   node scripts/configurar-u2.mjs
 *
 * 1. Agrega los comandos "api" (servidor de sincronización) y "test:unit" a package.json.
 * 2. Ajusta el límite de tamaño de los estilos por componente en angular.json,
 *    para que la compilación de producción (y para Android) no falle.
 * 3. Crea el archivo db.json del servidor si aún no existe.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const leer = archivo => JSON.parse(readFileSync(archivo, 'utf8'));
const escribir = (archivo, datos) => writeFileSync(archivo, JSON.stringify(datos, null, 2) + '\n');

// 1. Comandos de npm
const paquete = leer('package.json');
paquete.scripts = {
  ...paquete.scripts,
  api: 'json-server db.json --port 3000',
  'test:unit': 'ng test --no-watch',
};
escribir('package.json', paquete);
console.log('package.json: se agregaron los comandos "npm run api" y "npm run test:unit"');

// 2. Límite de estilos por componente
const angular = leer('angular.json');
const proyecto = Object.values(angular.projects)[0];
const produccion = proyecto.architect.build.configurations.production;
produccion.budgets = (produccion.budgets ?? []).map(limite =>
  limite.type === 'anyComponentStyle' ? { ...limite, maximumWarning: '16kb', maximumError: '24kb' } : limite,
);
escribir('angular.json', angular);
console.log('angular.json: límite de estilos por componente ajustado a 24 kB');

// 3. Base de datos del servidor de sincronización
if (!existsSync('db.json')) {
  escribir('db.json', { tareas: [] });
  console.log('db.json: creado');
} else {
  console.log('db.json: ya existía, no se modificó');
}

console.log('\nListo. Ya puedes ejecutar "npm run api" en una terminal y "ionic serve" en otra.');
