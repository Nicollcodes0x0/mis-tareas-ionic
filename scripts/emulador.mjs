/**
 * Controla el emulador de Android para probar distintos escenarios de uso sin salir de la terminal.
 *
 *   npm run emulador -- <comando> [opciones]
 *
 * Comandos:
 *   dispositivos               Lista los emuladores conectados con su versión de Android.
 *   puertos                    Conecta el emulador con el servidor (3000), Firebase (9099) e ionic serve (8100).
 *   gps <lugar | lat,lng>      Cambia la ubicación del GPS (lugares: santiago, valparaiso, concepcion, punta-arenas, oceano).
 *   red <normal | lenta | sin> Simula una red rápida, una red 2G lenta o un dispositivo sin conexión.
 *   permisos <conceder | revocar>  Concede o quita los permisos de cámara y ubicación.
 *   bateria <porcentaje>       Simula batería baja (por ejemplo, 10) sin cargador.
 *   rotar                      Gira la pantalla del emulador.
 *   almacenamiento             Muestra cómo guarda la app sus datos en el dispositivo (para auditar el cifrado).
 *   registro                   Muestra en vivo los mensajes [MisTareas] de la app (Logcat filtrado).
 *   reiniciar                  Cierra y vuelve a abrir la app.
 *
 * Opción: --serial emulator-5556  para elegir un emulador cuando hay varios abiertos.
 */
import { spawn } from 'node:child_process';
import { PAQUETE, adb, listarDispositivos, rutaAdb } from './adb.mjs';

const LUGARES = {
  santiago: [-33.4372, -70.6506, 'Plaza de Armas, Santiago'],
  valparaiso: [-33.0472, -71.6127, 'Valparaíso'],
  concepcion: [-36.8270, -73.0503, 'Concepción'],
  'punta-arenas': [-53.1638, -70.9171, 'Punta Arenas'],
  // Coordenadas en el mar: sirven para probar qué pasa cuando la API no encuentra una dirección.
  oceano: [-33.5, -75.0, 'Océano Pacífico'],
};

const argumentos = process.argv.slice(2);
const indiceSerial = argumentos.indexOf('--serial');
const serial = indiceSerial >= 0 ? argumentos.splice(indiceSerial, 2)[1] : process.env.ANDROID_SERIAL;
const [comando, ...resto] = argumentos;

function emu(...parametros) {
  return adb(['emu', ...parametros], { serial });
}

function shell(...parametros) {
  return adb(['shell', ...parametros], { serial });
}

const comandos = {
  dispositivos() {
    const lista = listarDispositivos();
    if (!lista.length) {
      console.log('No hay emuladores abiertos. Ábrelos desde Android Studio > Device Manager.');
      return;
    }
    console.table(
      lista.map(d => ({
        Serial: d.serial,
        Tipo: d.emulador ? 'Emulador' : 'Teléfono',
        Dispositivo: d.avd || d.modelo,
        Android: d.android,
        API: d.api,
      })),
    );
  },

  puertos() {
    const destinos = serial ? [serial] : listarDispositivos().map(d => d.serial);
    if (!destinos.length) throw new Error('No hay emuladores conectados.');
    for (const destino of destinos) {
      for (const puerto of [3000, 9099, 8100]) adb(['reverse', `tcp:${puerto}`, `tcp:${puerto}`], { serial: destino });
      console.log(`${destino}: localhost:3000, :9099 y :8100 del emulador apuntan al computador.`);
    }
  },

  gps(lugar = 'santiago') {
    const [lat, lng, nombre] = LUGARES[lugar] ?? [...lugar.split(',').map(Number), lugar];
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error(`Lugar desconocido: ${lugar}`);
    // Atención: "geo fix" recibe primero la longitud y después la latitud.
    emu('geo', 'fix', String(lng), String(lat));
    console.log(`GPS del emulador en ${nombre} (${lat}, ${lng}).`);
  },

  red(modo = 'normal') {
    if (modo === 'sin') {
      shell('svc', 'wifi', 'disable');
      shell('svc', 'data', 'disable');
      console.log('Emulador sin conexión (wifi y datos desactivados).');
      return;
    }
    shell('svc', 'wifi', 'enable');
    shell('svc', 'data', 'enable');
    if (modo === 'lenta') {
      emu('network', 'speed', 'gsm');
      emu('network', 'delay', 'gprs');
      console.log('Red lenta: velocidad GSM (14 kbit/s) y latencia GPRS (150-550 ms).');
    } else {
      emu('network', 'speed', 'full');
      emu('network', 'delay', 'none');
      console.log('Red normal, sin límite de velocidad.');
    }
  },

  permisos(accion = 'revocar') {
    const verbo = accion === 'conceder' ? 'grant' : 'revoke';
    for (const permiso of ['CAMERA', 'ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION']) {
      shell('pm', verbo, PAQUETE, `android.permission.${permiso}`);
    }
    console.log(`Permisos de cámara y ubicación ${accion === 'conceder' ? 'concedidos' : 'revocados'}.`);
  },

  bateria(porcentaje = '10') {
    emu('power', 'ac', 'off');
    emu('power', 'status', 'discharging');
    emu('power', 'capacity', String(porcentaje));
    console.log(`Batería simulada en ${porcentaje} % y sin cargador.`);
  },

  rotar() {
    emu('rotate');
    console.log('Pantalla girada.');
  },

  almacenamiento() {
    const contenido = shell('run-as', PAQUETE, 'cat', 'shared_prefs/CapacitorStorage.xml');
    console.log('Contenido de shared_prefs/CapacitorStorage.xml (como lo vería alguien con acceso al dispositivo):\n');
    console.log(contenido.replace(/(enc:v1:[A-Za-z0-9+/=]{24})[A-Za-z0-9+/=:]+/g, '$1…'));
    const cifrados = (contenido.match(/enc:v1:/g) ?? []).length;
    console.log(`\n${cifrados} dato(s) cifrado(s) con AES-GCM.`);
  },

  registro() {
    const pid = shell('pidof', PAQUETE);
    if (!pid) throw new Error('La app no está abierta en el emulador.');
    console.log('Mostrando los mensajes de la app (Ctrl + C para salir)...\n');
    const proceso = spawn(rutaAdb(), [...(serial ? ['-s', serial] : []), 'logcat', '-v', 'time', `--pid=${pid}`], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    proceso.stdout.on('data', datos => {
      for (const linea of datos.toString().split('\n')) {
        if (/MisTareas|Capacitor\/Console|AndroidRuntime|FATAL/.test(linea)) console.log(linea);
      }
    });
  },

  reiniciar() {
    shell('am', 'force-stop', PAQUETE);
    shell('monkey', '-p', PAQUETE, '-c', 'android.intent.category.LAUNCHER', '1');
    console.log('App reiniciada.');
  },
};

try {
  const accion = comandos[comando];
  if (!accion) {
    console.log(
      'Uso: npm run emulador -- <dispositivos | puertos | gps | red | permisos | bateria | rotar | almacenamiento | registro | reiniciar>',
    );
    process.exit(comando ? 1 : 0);
  }
  accion(...resto);
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
