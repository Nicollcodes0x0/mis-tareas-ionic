/**
 * Orden de las pruebas: por número de archivo, dejando la cámara al final,
 * porque abrir la app de cámara del sistema es lo que más recursos usa en el emulador.
 */
const Sequencer = require('@jest/test-sequencer').default;

class OrdenPruebas extends Sequencer {
  sort(pruebas) {
    const peso = ruta => (/camara/.test(ruta) ? 1 : 0);
    return [...pruebas].sort((a, b) => peso(a.path) - peso(b.path) || a.path.localeCompare(b.path));
  }
}

module.exports = OrdenPruebas;
