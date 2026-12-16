import type { Routes } from '@angular/router';

import { authGuard, invitadoGuard } from './core/auth.guard';

/**
 * Rutas de la aplicación.
 * Cada página se carga de forma diferida (lazy loading) solo cuando se visita.
 * Las páginas con tareas están protegidas: requieren haber iniciado sesión.
 */
export const routes: Routes = [
  {
    path: 'login',
    canActivate: [invitadoGuard],
    loadComponent: () => import('./pages/login/login.page').then(m => m.LoginPage),
  },
  {
    path: 'home',
    canActivate: [authGuard],
    loadComponent: () => import('./home/home.page').then(m => m.HomePage),
  },
  {
    path: 'tarea/:id',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/detalle/detalle.page').then(m => m.DetallePage),
  },
  {
    path: 'mascota',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/mascota/mascota.page').then(m => m.MascotaPage),
  },
  {
    path: 'sincronizacion',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/sincronizacion/sincronizacion.page').then(m => m.SincronizacionPage),
  },
  {
    path: 'permisos',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/permisos/permisos.page').then(m => m.PermisosPage),
  },
  {
    path: 'diagnostico',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/diagnostico/diagnostico.page').then(m => m.DiagnosticoPage),
  },
  {
    path: 'acerca',
    canActivate: [authGuard],
    loadComponent: () => import('./pages/acerca/acerca.page').then(m => m.AcercaPage),
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full',
  },
  {
    path: '**',
    redirectTo: 'home',
  },
];
