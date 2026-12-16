import { TestBed } from '@angular/core/testing';

import { ErrorValidacion } from '../core/errores';
import { PROVEEDOR_AUTH } from '../core/firebase';
import { PREFERENCIAS } from '../core/plugins';
import { RegistroService } from '../core/registro';
import { crearPreferenciasEnMemoria, crearProveedorAuthSimulado } from '../testing/simulados';

import { AuthService, INACTIVIDAD_MAXIMA, traducirErrorAuth } from './auth.service';

describe('AuthService (Firebase Authentication)', () => {
  const CLAVE = 'Clave1234';

  function configurar(inicial: Record<string, unknown> = {}) {
    const preferencias = crearPreferenciasEnMemoria(inicial);
    const firebase = crearProveedorAuthSimulado();
    TestBed.configureTestingModule({
      providers: [
        { provide: PREFERENCIAS, useValue: preferencias.plugin },
        { provide: PROVEEDOR_AUTH, useValue: firebase.proveedor },
        { provide: INACTIVIDAD_MAXIMA, useValue: 1000 },
      ],
    });
    return { auth: TestBed.inject(AuthService), datos: preferencias.datos, firebase };
  }

  it('crea la cuenta en Firebase con el correo normalizado e inicia la sesión', async () => {
    const { auth, firebase } = configurar();
    const usuario = await auth.registrar('  Nicoll ', 'Nicoll@Correo.cl', CLAVE);
    expect(firebase.proveedor.registrar).toHaveBeenCalledWith('nicoll@correo.cl', CLAVE, 'Nicoll');
    expect(usuario).toMatchObject({ nombre: 'Nicoll', correo: 'nicoll@correo.cl', verificado: false });
    expect(auth.autenticado()).toBe(true);
  });

  it.each([
    ['nombre muy corto', 'N', 'n@correo.cl', CLAVE, 'nombre'],
    ['correo inválido', 'Nicoll', 'nicoll.correo.cl', CLAVE, 'correo válido'],
    ['contraseña corta', 'Nicoll', 'n@correo.cl', 'Cl4ve', '8 caracteres'],
    ['contraseña sin mayúscula', 'Nicoll', 'n@correo.cl', 'clave1234', 'mayúscula'],
    ['contraseña sin número', 'Nicoll', 'n@correo.cl', 'ClaveSegura', 'número'],
  ])('rechaza el registro con %s sin consultar a Firebase', async (_caso, nombre, correo, clave, mensaje) => {
    const { auth, firebase } = configurar();
    await expect(auth.registrar(nombre, correo, clave)).rejects.toThrow(mensaje);
    await expect(auth.registrar(nombre, correo, clave)).rejects.toBeInstanceOf(ErrorValidacion);
    expect(firebase.proveedor.registrar).not.toHaveBeenCalled();
  });

  it('traduce el error de Firebase cuando el correo ya está registrado', async () => {
    const { auth } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    await expect(auth.registrar('Otra', 'NICOLL@correo.cl', 'OtraClave99')).rejects.toThrow('Ya existe una cuenta');
  });

  it('inicia sesión con los datos correctos', async () => {
    const { auth } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    await auth.cerrarSesion();
    expect(auth.autenticado()).toBe(false);
    await expect(auth.iniciarSesion('nicoll@correo.cl', CLAVE)).resolves.toMatchObject({ nombre: 'Nicoll' });
  });

  it('usa el mismo mensaje para correo o contraseña incorrectos (no revela cuál falló)', async () => {
    const { auth } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    const claveMala = await auth.iniciarSesion('nicoll@correo.cl', 'Otra12345').catch(e => e.message);
    const correoMalo = await auth.iniciarSesion('nadie@correo.cl', CLAVE).catch(e => e.message);
    expect(claveMala).toBe('Correo o contraseña incorrectos');
    expect(correoMalo).toBe(claveMala);
  });

  it('bloquea en el dispositivo tras 5 intentos fallidos, sin seguir consultando a Firebase', async () => {
    const { auth, firebase } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    for (let i = 0; i < 5; i++) await auth.iniciarSesion('nicoll@correo.cl', 'Mala12345').catch(() => undefined);
    firebase.proveedor.ingresar.mockClear();
    await expect(auth.iniciarSesion('nicoll@correo.cl', CLAVE)).rejects.toThrow('Demasiados intentos');
    expect(firebase.proveedor.ingresar).not.toHaveBeenCalled();
  });

  it.each([
    ['auth/too-many-requests', 'Demasiados intentos'],
    ['auth/network-request-failed', 'No hay conexión'],
    ['auth/user-disabled', 'deshabilitada'],
    ['auth/otro-codigo', 'No se pudo completar'],
  ])('traduce el código %s de Firebase a un mensaje claro', (codigo, mensaje) => {
    expect(traducirErrorAuth({ code: codigo }).message).toContain(mensaje);
  });

  it('restaura la sesión que Firebase tenía guardada al abrir la app', async () => {
    const { auth, firebase } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: PROVEEDOR_AUTH, useValue: firebase.proveedor },
        { provide: PREFERENCIAS, useValue: crearPreferenciasEnMemoria().plugin },
      ],
    });
    const nueva = TestBed.inject(AuthService);
    await nueva.listo;
    expect(nueva.usuario()?.correo).toBe('nicoll@correo.cl');
  });

  it('responde igual al pedir un enlace de contraseña para un correo no registrado', async () => {
    const { auth } = configurar();
    await expect(auth.restablecerContrasena('nadie@correo.cl')).resolves.toBeUndefined();
    await expect(auth.restablecerContrasena('no-es-correo')).rejects.toBeInstanceOf(ErrorValidacion);
  });

  it('actualiza el estado cuando la persona verifica su correo', async () => {
    const { auth, firebase } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    expect(auth.verificado()).toBe(false);
    firebase.verificarCorreo('nicoll@correo.cl');
    await expect(auth.actualizarVerificacion()).resolves.toBe(true);
  });

  it('entrega el token solo con una sesión iniciada', async () => {
    const { auth } = configurar();
    await auth.listo;
    await expect(auth.obtenerToken()).resolves.toBeNull();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    await expect(auth.obtenerToken()).resolves.toMatch(/^token-/);
  });

  it('traslada las tareas de la cuenta local de la Unidad 2 y borra esa cuenta del dispositivo', async () => {
    const tareas = [{ id: 1, titulo: 'Tarea antigua', sincronizada: true, remotoId: 'r1' }];
    const { auth, datos } = configurar({
      usuarios: [{ id: 'local-1', correo: 'nicoll@correo.cl', sal: 'a', hash: 'b' }],
      sesion: { usuarioId: 'local-1' },
      'tareas_local-1': tareas,
    });
    const usuario = await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    const trasladadas = JSON.parse(datos.get(`tareas_${usuario.id}`) ?? '[]');
    expect(trasladadas).toEqual([{ ...tareas[0], sincronizada: false }]);
    expect(datos.has('tareas_local-1')).toBe(false);
    expect(datos.has('usuarios')).toBe(false);
    expect(datos.has('sesion')).toBe(false);
  });

  it('cierra la sesión si la app estuvo en segundo plano más del tiempo permitido', async () => {
    const { auth } = configurar();
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    const visibilidad = vi.spyOn(document, 'visibilityState', 'get');
    const ahora = vi.spyOn(Date, 'now');
    ahora.mockReturnValue(1_000_000);
    visibilidad.mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    ahora.mockReturnValue(1_000_000 + 5_000);
    visibilidad.mockReturnValue('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.waitFor(() => expect(auth.sesionExpirada()).toBe(true));
    expect(auth.autenticado()).toBe(false);
    visibilidad.mockRestore();
    ahora.mockRestore();
  });

  it('nunca escribe la contraseña ni el token en el registro de depuración', async () => {
    const { auth } = configurar();
    const registro = TestBed.inject(RegistroService);
    await auth.registrar('Nicoll', 'nicoll@correo.cl', CLAVE);
    await auth.iniciarSesion('nicoll@correo.cl', 'Equivocada1').catch(() => undefined);
    const texto = registro.exportar();
    expect(texto).not.toContain(CLAVE);
    expect(texto).not.toContain('Equivocada1');
    expect(texto).not.toContain('token-');
  });
});
