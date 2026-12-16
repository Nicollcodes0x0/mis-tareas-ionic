import { Component, computed, effect, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonApp, IonRouterOutlet, IonMenu, IonContent, IonList, IonItem,
  IonIcon, IonLabel, IonMenuToggle, MenuController, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  listOutline, informationCircleOutline, checkmarkDoneCircle, pawOutline,
  cloudOutline, shieldCheckmarkOutline, logOutOutline, bugOutline, mailUnreadOutline
} from 'ionicons/icons';

import { AuthService } from './services/auth.service';
import { PermisosService } from './services/permisos.service';
import { SincronizacionService } from './services/sincronizacion.service';
import { TareasService } from './services/tareas.service';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  imports: [
    RouterLink, RouterLinkActive,
    IonApp, IonRouterOutlet, IonMenu, IonContent, IonList, IonItem,
    IonIcon, IonLabel, IonMenuToggle
  ],
})
export class AppComponent {
  private readonly tareasService = inject(TareasService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly menu = inject(MenuController);
  private readonly toastCtrl = inject(ToastController);
  // Se crea al iniciar la app para que la sincronización automática quede activa.
  private readonly sincronizacion = inject(SincronizacionService);
  private readonly permisos = inject(PermisosService);

  readonly usuario = this.auth.usuario;
  readonly verificado = this.auth.verificado;
  readonly pendientes = this.tareasService.pendientes;
  readonly porSincronizar = this.sincronizacion.pendientes;
  readonly inicial = computed(() => this.usuario()?.nombre.charAt(0).toUpperCase() ?? '');

  readonly paginas = [
    { titulo: 'Mis tareas', url: '/home', icono: 'list-outline' },
    { titulo: 'Mi mascota', url: '/mascota', icono: 'paw-outline' },
    { titulo: 'Sincronización', url: '/sincronizacion', icono: 'cloud-outline' },
    { titulo: 'Permisos', url: '/permisos', icono: 'shield-checkmark-outline' },
    { titulo: 'Diagnóstico', url: '/diagnostico', icono: 'bug-outline' },
    { titulo: 'Acerca de', url: '/acerca', icono: 'information-circle-outline' },
  ];

  constructor() {
    addIcons({
      listOutline, informationCircleOutline, checkmarkDoneCircle, pawOutline,
      cloudOutline, shieldCheckmarkOutline, logOutOutline, bugOutline, mailUnreadOutline
    });
    // Si la sesión se cerró por inactividad, se vuelve al inicio de sesión y se explica por qué.
    effect(() => {
      if (!this.auth.sesionExpirada()) return;
      void this.router.navigateByUrl('/login', { replaceUrl: true });
      void this.mostrarToast('Por seguridad, cerramos tu sesión después de 15 minutos sin uso');
    });
    // Consulta el estado de los permisos al iniciar (sin pedir nada). Así además quedan
    // cargados los plugins de cámara y GPS, y funcionan aunque después se pierda la conexión.
    void this.permisos.refrescar();
  }

  async reenviarVerificacion(): Promise<void> {
    try {
      if (await this.auth.actualizarVerificacion()) {
        await this.mostrarToast('Tu correo ya está verificado');
        return;
      }
      await this.auth.reenviarVerificacion();
      await this.mostrarToast('Te enviamos un nuevo correo de verificación');
    } catch {
      await this.mostrarToast('No se pudo enviar el correo. Intenta más tarde');
    }
  }

  private async mostrarToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2400, position: 'bottom', cssClass: 'toast-pastel' });
    await toast.present();
  }

  async cerrarSesion(): Promise<void> {
    await this.menu.close();
    await this.auth.cerrarSesion();
    await this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
