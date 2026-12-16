import { InjectionToken } from '@angular/core';
import { type FirebaseOptions, getApps, initializeApp } from 'firebase/app';
import {
  type Auth,
  type User,
  browserLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';

import { environment } from '../../environments/environment';

/** Datos de la persona autenticada que entrega el proveedor (Firebase). */
export interface UsuarioAutenticado {
  uid: string;
  correo: string;
  nombre: string | null;
  verificado: boolean;
}

/**
 * Operaciones de autenticación que usa la app (patrón Adaptador).
 * La implementación real usa Firebase Authentication; en las pruebas se reemplaza por una simulada.
 */
export interface ProveedorAuth {
  /** Avisa cada vez que cambia la sesión. Devuelve una función para dejar de escuchar. */
  observar(alCambiar: (usuario: UsuarioAutenticado | null) => void): () => void;
  registrar(correo: string, contrasena: string, nombre: string): Promise<UsuarioAutenticado>;
  ingresar(correo: string, contrasena: string): Promise<UsuarioAutenticado>;
  salir(): Promise<void>;
  enviarVerificacion(): Promise<void>;
  restablecerContrasena(correo: string): Promise<void>;
  recargar(): Promise<UsuarioAutenticado | null>;
  obtenerToken(): Promise<string | null>;
  /** Indica si se usa el emulador local de Firebase (modo desarrollo y pruebas). */
  readonly usaEmulador: boolean;
}

function aUsuario(usuario: User, nombre?: string): UsuarioAutenticado {
  return {
    uid: usuario.uid,
    correo: usuario.email ?? '',
    nombre: nombre ?? usuario.displayName,
    verificado: usuario.emailVerified,
  };
}

/** Crea el proveedor de Firebase Authentication con la configuración del environment. */
export function crearProveedorFirebase(configuracion: FirebaseOptions, urlEmulador: string | null): ProveedorAuth {
  const app = getApps()[0] ?? initializeApp(configuracion);
  // initializeAuth con IndexedDB: recomendado para apps con Capacitor, la sesión se conserva sin conexión.
  const auth: Auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
  auth.languageCode = 'es';
  if (urlEmulador) connectAuthEmulator(auth, urlEmulador, { disableWarnings: true });

  return {
    usaEmulador: !!urlEmulador,
    observar: alCambiar => onAuthStateChanged(auth, usuario => alCambiar(usuario ? aUsuario(usuario) : null)),
    async registrar(correo, contrasena, nombre) {
      const { user } = await createUserWithEmailAndPassword(auth, correo, contrasena);
      await updateProfile(user, { displayName: nombre });
      try {
        await sendEmailVerification(user);
      } catch {
        // Si falla el envío, la persona puede pedirlo de nuevo desde el menú.
      }
      return aUsuario(user, nombre);
    },
    async ingresar(correo, contrasena) {
      const { user } = await signInWithEmailAndPassword(auth, correo, contrasena);
      return aUsuario(user);
    },
    salir: () => signOut(auth),
    async enviarVerificacion() {
      if (auth.currentUser) await sendEmailVerification(auth.currentUser);
    },
    restablecerContrasena: correo => sendPasswordResetEmail(auth, correo),
    async recargar() {
      if (!auth.currentUser) return null;
      await auth.currentUser.reload();
      return aUsuario(auth.currentUser);
    },
    async obtenerToken() {
      try {
        return (await auth.currentUser?.getIdToken()) ?? null;
      } catch {
        return null;
      }
    },
  };
}

export const PROVEEDOR_AUTH = new InjectionToken<ProveedorAuth>('Proveedor de autenticación', {
  providedIn: 'root',
  factory: () => crearProveedorFirebase(environment.firebase, environment.firebaseEmulador),
});
