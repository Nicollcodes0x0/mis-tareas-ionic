import { DestroyRef, Injectable, InjectionToken, computed, inject, signal } from '@angular/core';

import { ErrorApp, ErrorValidacion } from '../core/errores';
import { PROVEEDOR_AUTH, type UsuarioAutenticado } from '../core/firebase';
import { RegistroService } from '../core/registro';
import { esContrasenaSegura, esCorreoValido, limpiarTexto } from '../core/validacion';

import { AlmacenamientoService } from './almacenamiento.service';

export interface UsuarioPublico {
  id: string;
  nombre: string;
  correo: string;
  /** El correo fue confirmado con el enlace que envía Firebase. */
  verificado: boolean;
}

/** Error de autenticación con un mensaje claro para la persona usuaria. */
export class ErrorAutenticacion extends ErrorApp {
  constructor(
    mensaje: string,
    readonly codigo: string,
  ) {
    super(mensaje);
  }
}

/** Tiempo (ms) en segundo plano tras el que se cierra la sesión. */
export const INACTIVIDAD_MAXIMA = new InjectionToken<number>('Inactividad máxima (ms)', {
  providedIn: 'root',
  factory: () => 15 * 60 * 1000,
});

const MAXIMO_INTENTOS = 5;
const BLOQUEO_MS = 30_000;
/** Claves de la versión anterior (Unidad 2), con cuentas guardadas solo en el dispositivo. */
const CLAVE_USUARIOS_LOCALES = 'usuarios';
const CLAVE_SESION_LOCAL = 'sesion';
const DATOS_POR_USUARIO = ['tareas_', 'eliminaciones_', 'mascota_'];
const CREDENCIALES_INCORRECTAS = 'Correo o contraseña incorrectos';

/** Traduce los códigos de error de Firebase Authentication a mensajes en español. */
export function traducirErrorAuth(error: unknown): ErrorApp {
  if (error instanceof ErrorApp) return error;
  const codigo = (error as { code?: string })?.code ?? 'desconocido';
  const mensajes: Record<string, string> = {
    'auth/invalid-credential': CREDENCIALES_INCORRECTAS,
    'auth/invalid-login-credentials': CREDENCIALES_INCORRECTAS,
    'auth/wrong-password': CREDENCIALES_INCORRECTAS,
    'auth/user-not-found': CREDENCIALES_INCORRECTAS,
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo',
    'auth/invalid-email': 'Ingresa un correo válido',
    'auth/weak-password': 'La contraseña no cumple los requisitos de seguridad',
    'auth/password-does-not-meet-requirements': 'La contraseña no cumple los requisitos de seguridad',
    'auth/too-many-requests': 'Demasiados intentos. Por seguridad, espera unos minutos e intenta de nuevo',
    'auth/network-request-failed': 'No hay conexión con el servicio de inicio de sesión',
    'auth/user-disabled': 'Esta cuenta fue deshabilitada',
    'auth/invalid-api-key': 'Firebase no está configurado correctamente (revisa environment.ts)',
    'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'Firebase no está configurado correctamente (revisa environment.ts)',
  };
  return new ErrorAutenticacion(mensajes[codigo] ?? 'No se pudo completar el inicio de sesión', codigo);
}

/**
 * Autenticación con Firebase Authentication.
 * Firebase verifica las contraseñas en sus servidores (nunca se guardan en el dispositivo),
 * entrega tokens firmados que vencen cada hora y frena los ataques de fuerza bruta.
 * La app agrega validación de contraseñas seguras, bloqueo local tras 5 intentos,
 * verificación del correo y cierre de sesión por inactividad.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly proveedor = inject(PROVEEDOR_AUTH);
  private readonly almacen = inject(AlmacenamientoService);
  private readonly registro = inject(RegistroService);
  private readonly inactividadMaxima = inject(INACTIVIDAD_MAXIMA);
  private readonly destruir = inject(DestroyRef);

  private readonly _usuario = signal<UsuarioPublico | null>(null);
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);
  readonly verificado = computed(() => this._usuario()?.verificado ?? false);
  /** Se activa cuando la sesión se cerró sola por inactividad. */
  readonly sesionExpirada = signal(false);
  readonly usaEmulador = this.proveedor.usaEmulador;

  /** Se resuelve cuando Firebase terminó de revisar si había una sesión guardada. */
  readonly listo: Promise<void>;

  private intentosFallidos = 0;
  private bloqueadoHasta = 0;
  private ocultaDesde: number | null = null;
  private cola: Promise<void> = Promise.resolve();

  constructor() {
    let marcarListo!: () => void;
    this.listo = new Promise<void>(resolver => (marcarListo = resolver));
    // Si no hay respuesta (por ejemplo, sin conexión la primera vez), la app no queda esperando.
    const espera = setTimeout(() => marcarListo(), 5000);

    const dejarDeObservar = this.proveedor.observar(usuario => {
      void this.aplicar(usuario).finally(() => {
        clearTimeout(espera);
        marcarListo();
      });
    });
    this.vigilarInactividad();
    this.destruir.onDestroy(() => {
      clearTimeout(espera);
      dejarDeObservar();
    });
  }

  async registrar(nombre: string, correo: string, contrasena: string): Promise<UsuarioPublico> {
    const nombreLimpio = limpiarTexto(nombre, 40);
    const correoNormalizado = correo.trim().toLowerCase();

    if (nombreLimpio.length < 2) throw new ErrorValidacion('Ingresa tu nombre (mínimo 2 letras)');
    if (!esCorreoValido(correoNormalizado)) throw new ErrorValidacion('Ingresa un correo válido');
    if (!esContrasenaSegura(contrasena)) {
      throw new ErrorValidacion('La contraseña debe tener 8 caracteres o más, con mayúscula, minúscula y número');
    }

    try {
      const usuario = await this.proveedor.registrar(correoNormalizado, contrasena, nombreLimpio);
      await this.aplicar({ ...usuario, nombre: nombreLimpio });
      this.registro.info('auth', 'Cuenta creada. Se envió el correo de verificación');
      return this._usuario()!;
    } catch (error) {
      const traducido = traducirErrorAuth(error);
      this.registro.advertencia('auth', `No se pudo crear la cuenta: ${traducido.message}`, codigoDe(error));
      throw traducido;
    }
  }

  async iniciarSesion(correo: string, contrasena: string): Promise<UsuarioPublico> {
    const restante = this.bloqueadoHasta - Date.now();
    if (restante > 0) {
      throw new ErrorValidacion(`Demasiados intentos. Espera ${Math.ceil(restante / 1000)} segundos`);
    }
    const correoNormalizado = correo.trim().toLowerCase();

    try {
      if (!esCorreoValido(correoNormalizado) || !contrasena) throw new ErrorAutenticacion(CREDENCIALES_INCORRECTAS, 'local');
      const usuario = await this.proveedor.ingresar(correoNormalizado, contrasena);
      this.intentosFallidos = 0;
      await this.aplicar(usuario);
      this.registro.info('auth', 'Inicio de sesión correcto');
      return this._usuario()!;
    } catch (error) {
      const traducido = traducirErrorAuth(error);
      if (traducido.message === CREDENCIALES_INCORRECTAS) this.contarIntentoFallido();
      this.registro.advertencia('auth', `Inicio de sesión rechazado: ${traducido.message}`, codigoDe(error));
      throw traducido;
    }
  }

  async cerrarSesion(): Promise<void> {
    try {
      await this.proveedor.salir();
    } finally {
      this._usuario.set(null);
      this.registro.info('auth', 'Sesión cerrada');
    }
  }

  /** Envía el enlace para cambiar la contraseña. La respuesta es la misma exista o no la cuenta. */
  async restablecerContrasena(correo: string): Promise<void> {
    const correoNormalizado = correo.trim().toLowerCase();
    if (!esCorreoValido(correoNormalizado)) throw new ErrorValidacion('Escribe tu correo para enviarte el enlace');
    try {
      await this.proveedor.restablecerContrasena(correoNormalizado);
    } catch (error) {
      // No se revela si el correo está registrado.
      if (codigoDe(error) !== 'auth/user-not-found') throw traducirErrorAuth(error);
    }
  }

  async reenviarVerificacion(): Promise<void> {
    try {
      await this.proveedor.enviarVerificacion();
    } catch (error) {
      throw traducirErrorAuth(error);
    }
  }

  /** Consulta a Firebase si la persona ya confirmó su correo. */
  async actualizarVerificacion(): Promise<boolean> {
    const usuario = await this.proveedor.recargar();
    if (usuario) await this.aplicar(usuario);
    return this.verificado();
  }

  /** Token de Firebase (JWT) para que el servidor pueda verificar a la persona. */
  obtenerToken(): Promise<string | null> {
    return this.autenticado() ? this.proveedor.obtenerToken() : Promise.resolve(null);
  }

  // ---------- Internos ----------

  private contarIntentoFallido(): void {
    this.intentosFallidos++;
    if (this.intentosFallidos >= MAXIMO_INTENTOS) {
      this.bloqueadoHasta = Date.now() + BLOQUEO_MS;
      this.intentosFallidos = 0;
      this.registro.advertencia('auth', `Bloqueo temporal tras ${MAXIMO_INTENTOS} intentos fallidos`);
    }
  }

  /** Aplica el usuario que entrega Firebase, en orden, después de trasladar sus datos antiguos. */
  private aplicar(usuario: UsuarioAutenticado | null): Promise<void> {
    this.cola = this.cola.then(async () => {
      if (!usuario) {
        this._usuario.set(null);
        return;
      }
      const actual = this._usuario();
      if (actual?.id !== usuario.uid) {
        try {
          await this.trasladarCuentaLocal(usuario);
        } catch (error) {
          this.registro.error('auth', 'No se pudieron trasladar los datos de la cuenta anterior', error);
        }
      }
      const nombre = usuario.nombre || (actual?.id === usuario.uid ? actual.nombre : '') || usuario.correo.split('@')[0];
      this._usuario.set({ id: usuario.uid, nombre, correo: usuario.correo, verificado: usuario.verificado });
      this.sesionExpirada.set(false);
    });
    return this.cola;
  }

  /**
   * En la Unidad 2 las cuentas se guardaban solo en el dispositivo.
   * Si la persona entra con el mismo correo, sus tareas y su mascota pasan a su cuenta de Firebase
   * y se borra la cuenta local, que incluía el hash de su contraseña.
   */
  private async trasladarCuentaLocal(usuario: UsuarioAutenticado): Promise<void> {
    const locales = await this.almacen.leer<{ id: string; correo: string }[]>(CLAVE_USUARIOS_LOCALES, []);
    if (!Array.isArray(locales) || !locales.length) return;
    const local = locales.find(u => u.correo === usuario.correo);
    if (!local || local.id === usuario.uid) return;

    for (const prefijo of DATOS_POR_USUARIO) {
      const texto = await this.almacen.leerTexto(prefijo + local.id);
      if (!texto) continue;
      if (!(await this.almacen.leerTexto(prefijo + usuario.uid))) {
        // Las tareas se marcan como no sincronizadas para enviarlas al servidor con la cuenta nueva.
        const contenido =
          prefijo === 'tareas_'
            ? JSON.stringify((JSON.parse(texto) as object[]).map(t => ({ ...t, sincronizada: false })))
            : texto;
        await this.almacen.guardarTexto(prefijo + usuario.uid, contenido);
      }
      await this.almacen.eliminar(prefijo + local.id);
    }

    const restantes = locales.filter(u => u.id !== local.id);
    if (restantes.length) await this.almacen.guardar(CLAVE_USUARIOS_LOCALES, restantes);
    else await this.almacen.eliminar(CLAVE_USUARIOS_LOCALES);
    await this.almacen.eliminar(CLAVE_SESION_LOCAL);
    this.registro.info('auth', 'Se trasladaron los datos de la cuenta local anterior a Firebase');
  }

  /** Si la app estuvo en segundo plano más del tiempo permitido, se cierra la sesión. */
  private vigilarInactividad(): void {
    if (typeof document === 'undefined') return;
    const alCambiar = () => {
      if (document.visibilityState === 'hidden') {
        this.ocultaDesde = Date.now();
        return;
      }
      const desde = this.ocultaDesde;
      this.ocultaDesde = null;
      if (desde !== null && this.autenticado() && Date.now() - desde > this.inactividadMaxima) {
        this.registro.info('auth', 'Sesión cerrada por inactividad');
        void this.cerrarSesion().then(() => this.sesionExpirada.set(true));
      }
    };
    document.addEventListener('visibilitychange', alCambiar);
    this.destruir.onDestroy(() => document.removeEventListener('visibilitychange', alCambiar));
  }
}

function codigoDe(error: unknown): string | undefined {
  return (error as { code?: string })?.code;
}
