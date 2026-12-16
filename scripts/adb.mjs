/**
 * Utilidades compartidas para usar adb (Android Debug Bridge) desde los scripts.
 * Busca adb en el PATH o en la carpeta del SDK de Android que instala Android Studio.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const PAQUETE = 'cl.ipss.mistareas';

export function rutaSdk() {
  const candidatos = [
    process.env.ANDROID_HOME,
    process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    join(homedir(), 'Library', 'Android', 'sdk'),
    join(homedir(), 'Android', 'Sdk'),
  ].filter(Boolean);
  return candidatos.find(ruta => existsSync(ruta)) ?? null;
}

export function rutaAdb() {
  const sdk = rutaSdk();
  const ejecutable = process.platform === 'win32' ? 'adb.exe' : 'adb';
  if (sdk && existsSync(join(sdk, 'platform-tools', ejecutable))) return join(sdk, 'platform-tools', ejecutable);
  return 'adb';
}

/** Ejecuta adb y devuelve su salida como texto. Con serial, el comando va a ese dispositivo. */
export function adb(argumentos, { serial, silencioso = false } = {}) {
  const completos = serial ? ['-s', serial, ...argumentos] : argumentos;
  try {
    return execFileSync(rutaAdb(), completos, { encoding: 'utf8', stdio: ['ignore', 'pipe', silencioso ? 'ignore' : 'pipe'] }).trim();
  } catch (error) {
    if (error.code === 'ENOENT') {
      throw new Error('No se encontró adb. Instala Android Studio o agrega platform-tools al PATH.');
    }
    throw new Error((error.stderr || error.stdout || error.message).toString().trim());
  }
}

/** Dispositivos y emuladores conectados, con su versión de Android. */
export function listarDispositivos() {
  const lineas = adb(['devices']).split('\n').slice(1);
  return lineas
    .map(linea => linea.trim().split(/\s+/))
    .filter(([serial, estado]) => serial && estado === 'device')
    .map(([serial]) => {
      const propiedad = nombre => adb(['shell', 'getprop', nombre], { serial, silencioso: true });
      return {
        serial,
        emulador: serial.startsWith('emulator-'),
        android: propiedad('ro.build.version.release'),
        api: Number(propiedad('ro.build.version.sdk')),
        modelo: propiedad('ro.product.model'),
        avd: serial.startsWith('emulator-') ? propiedad('ro.boot.qemu.avd_name').replace(/_/g, ' ') : '',
      };
    });
}
