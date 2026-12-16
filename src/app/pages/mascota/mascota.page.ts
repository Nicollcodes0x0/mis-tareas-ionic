import { Component, computed, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
  IonCard, IonCardContent, IonItem, IonInput, IonButton, IonIcon,
  ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  handLeftOutline, flashOutline, starOutline, restaurantOutline,
  checkmarkCircleOutline, timeOutline, trendingUpOutline, leafOutline,
  createOutline, listOutline
} from 'ionicons/icons';

import { MascotaComponent } from '../../components/mascota/mascota.component';
import { ETAPAS, MascotaService } from '../../services/mascota.service';

@Component({
  selector: 'app-mascota-page',
  templateUrl: './mascota.page.html',
  styleUrls: ['./mascota.page.scss'],
  imports: [
    FormsModule, RouterLink,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
    IonCard, IonCardContent, IonItem, IonInput, IonButton, IonIcon,
    MascotaComponent
  ],
})
export class MascotaPage {
  private readonly mascota = inject(MascotaService);
  private readonly toastCtrl = inject(ToastController);

  readonly nombre = this.mascota.nombre;
  readonly energia = this.mascota.energia;
  readonly nivel = this.mascota.nivel;
  readonly xpDelNivel = this.mascota.xpDelNivel;
  readonly xpPorNivel = this.mascota.xpPorNivel;
  readonly animo = this.mascota.animo;
  readonly etapa = this.mascota.etapa;
  readonly mensaje = this.mascota.mensaje;
  readonly totalComidas = this.mascota.totalComidas;
  readonly ultimaComida = this.mascota.ultimaComida;
  readonly ultimaCaricia = this.mascota.ultimaCaricia;

  readonly nombreEtapa = computed(() => ETAPAS[this.etapa()]);
  readonly porcentajeXp = computed(() => Math.round((this.xpDelNivel() / this.xpPorNivel) * 100));

  nuevoNombre = this.mascota.nombre();

  readonly pasos = [
    { icono: 'checkmark-circle-outline', texto: 'Cada tarea completada la alimenta y le da energía.' },
    { icono: 'star-outline', texto: 'Gana más experiencia con tareas de prioridad alta (30), media (20) o baja (15).' },
    { icono: 'time-outline', texto: 'Pierde un poco de energía cada hora sin tareas completadas.' },
    { icono: 'leaf-outline', texto: 'Evoluciona en el nivel 3 y en el nivel 5.' },
  ];

  constructor() {
    addIcons({
      handLeftOutline, flashOutline, starOutline, restaurantOutline,
      checkmarkCircleOutline, timeOutline, trendingUpOutline, leafOutline,
      createOutline, listOutline
    });
  }

  acariciar(): void {
    this.mascota.acariciar();
  }

  guardarNombre(): void {
    const nombre = this.nuevoNombre.trim();
    if (!nombre || nombre === this.nombre()) return;
    this.mascota.renombrar(nombre);
    this.nuevoNombre = this.nombre();
    this.mostrarToast(`Ahora tu mascota se llama ${this.nombre()}`);
  }

  private async mostrarToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: 1600,
      position: 'bottom',
      cssClass: 'toast-pastel',
    });
    await toast.present();
  }
}
