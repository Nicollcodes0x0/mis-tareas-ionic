import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  IonContent, IonItem, IonInput, IonButton, IonIcon, IonSegment, IonSegmentButton,
  IonLabel, IonInputPasswordToggle, IonSpinner, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  logInOutline, personAddOutline, lockClosedOutline, alertCircleOutline, checkmarkCircle, ellipseOutline, flaskOutline
} from 'ionicons/icons';

import { MascotaComponent } from '../../components/mascota/mascota.component';
import { mensajeDeError } from '../../core/errores';
import { requisitosContrasena } from '../../core/validacion';
import { AuthService } from '../../services/auth.service';

type Modo = 'ingresar' | 'registrar';

@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  imports: [
    FormsModule, MascotaComponent,
    IonContent, IonItem, IonInput, IonButton, IonIcon, IonSegment, IonSegmentButton,
    IonLabel, IonInputPasswordToggle, IonSpinner
  ],
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toastCtrl = inject(ToastController);

  readonly modo = signal<Modo>('ingresar');
  readonly cargando = signal(false);
  readonly error = signal('');
  readonly saludo = signal(0);
  readonly usaEmulador = this.auth.usaEmulador;
  readonly contrasenaActual = signal('');
  readonly requisitos = computed(() => requisitosContrasena(this.contrasenaActual()));

  nombre = '';
  correo = '';

  get contrasena(): string {
    return this.contrasenaActual();
  }
  set contrasena(valor: string) {
    this.contrasenaActual.set(valor ?? '');
  }

  constructor() {
    addIcons({ logInOutline, personAddOutline, lockClosedOutline, alertCircleOutline, checkmarkCircle, ellipseOutline, flaskOutline });
  }

  cambiarModo(valor: unknown): void {
    this.modo.set(valor === 'registrar' ? 'registrar' : 'ingresar');
    this.error.set('');
  }

  get formularioCompleto(): boolean {
    const base = this.correo.trim().length > 0 && this.contrasena.length > 0;
    return this.modo() === 'registrar' ? base && this.nombre.trim().length > 0 : base;
  }

  async enviar(): Promise<void> {
    if (!this.formularioCompleto || this.cargando()) return;
    this.cargando.set(true);
    this.error.set('');
    try {
      const usuario =
        this.modo() === 'registrar'
          ? await this.auth.registrar(this.nombre, this.correo, this.contrasena)
          : await this.auth.iniciarSesion(this.correo, this.contrasena);
      this.contrasena = '';
      this.saludo.set(Date.now());
      await this.mostrarToast(`Hola, ${usuario.nombre}`);
      await this.router.navigateByUrl('/home', { replaceUrl: true });
    } catch (error) {
      this.error.set(mensajeDeError(error, 'No se pudo iniciar sesión'));
    } finally {
      this.cargando.set(false);
    }
  }

  async olvideContrasena(): Promise<void> {
    if (this.cargando()) return;
    this.error.set('');
    this.cargando.set(true);
    try {
      await this.auth.restablecerContrasena(this.correo);
      await this.mostrarToast('Si el correo está registrado, te enviamos un enlace para cambiar la contraseña');
    } catch (error) {
      this.error.set(mensajeDeError(error, 'No se pudo enviar el enlace'));
    } finally {
      this.cargando.set(false);
    }
  }

  private async mostrarToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 2600, position: 'bottom', cssClass: 'toast-pastel' });
    await toast.present();
  }
}
