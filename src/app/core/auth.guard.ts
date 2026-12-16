import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

/** Protege las páginas privadas: si no hay sesión, redirige al inicio de sesión. */
export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  return auth.autenticado() ? true : router.createUrlTree(['/login']);
};

/** Evita mostrar el inicio de sesión a quien ya tiene una sesión abierta. */
export const invitadoGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  return auth.autenticado() ? router.createUrlTree(['/home']) : true;
};
