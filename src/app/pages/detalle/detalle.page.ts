import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
  IonCard, IonCardContent, IonItem, IonInput, IonSelect, IonSelectOption,
  IonButton, IonIcon, IonLabel, IonToggle, IonChip, IonSpinner,
  AlertController, NavController, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  saveOutline, trashOutline, flagOutline, calendarOutline,
  refreshOutline, alertCircleOutline, arrowBackOutline, locationOutline,
  navigateOutline, mapOutline, cloudDoneOutline, cloudUploadOutline, downloadOutline
} from 'ionicons/icons';

import { AvatarTareaComponent } from '../../components/avatar-tarea/avatar-tarea.component';
import { SelectorImagenComponent } from '../../components/selector-imagen/selector-imagen.component';
import { PermisoCanceladoError, mensajeDeError } from '../../core/errores';
import { esUbicacionPrecisa } from '../../core/validacion';
import { GeocodificacionService } from '../../services/geocodificacion.service';
import { MascotaService } from '../../services/mascota.service';
import type { Categoria, Prioridad, Tarea} from '../../services/tareas.service';
import {
  CATEGORIAS, PRIORIDADES, TareasService
} from '../../services/tareas.service';
import { UbicacionService } from '../../services/ubicacion.service';

@Component({
  selector: 'app-detalle',
  templateUrl: './detalle.page.html',
  styleUrls: ['./detalle.page.scss'],
  imports: [
    FormsModule, DatePipe,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent,
    IonCard, IonCardContent, IonItem, IonInput, IonSelect, IonSelectOption,
    IonButton, IonIcon, IonLabel, IonToggle, IonChip, IonSpinner,
    AvatarTareaComponent, SelectorImagenComponent
  ],
})
export class DetallePage {
  private readonly route = inject(ActivatedRoute);
  private readonly tareasService = inject(TareasService);
  private readonly navCtrl = inject(NavController);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);
  private readonly mascota = inject(MascotaService);
  private readonly ubicacionService = inject(UbicacionService);
  private readonly geocodificacion = inject(GeocodificacionService);

  readonly prioridades = PRIORIDADES;
  readonly categorias = CATEGORIAS;

  private readonly id = Number(this.route.snapshot.paramMap.get('id'));

  /** Tarea original, leída desde el servicio con el id de la URL. */
  tarea: Tarea | undefined;
  /** Versión siempre actualizada de la tarea (por ejemplo, cuando llega la dirección). */
  readonly tareaActual = computed(() => this.tareasService.tareas().find(t => t.id === this.id));
  readonly cargando = signal(true);
  readonly obteniendoUbicacion = signal(false);

  // Copia editable de los datos
  titulo = '';
  descripcion = '';
  prioridad: Prioridad = 'media';
  categoria: Categoria = 'estudio';
  completada = false;
  imagen: string | null | undefined = null;
  avatar: string | null | undefined = null;

  constructor() {
    addIcons({
      saveOutline, trashOutline, flagOutline, calendarOutline,
      refreshOutline, alertCircleOutline, arrowBackOutline, locationOutline,
      navigateOutline, mapOutline, cloudDoneOutline, cloudUploadOutline, downloadOutline
    });

    // Las tareas se leen del dispositivo de forma asíncrona: se espera a que estén cargadas.
    effect(() => {
      if (!this.tareasService.cargadas() || !this.cargando()) return;
      untracked(() => {
        this.tarea = this.tareasService.obtenerPorId(this.id);
        if (this.tarea) {
          this.titulo = this.tarea.titulo;
          this.descripcion = this.tarea.descripcion;
          this.prioridad = this.tarea.prioridad;
          this.categoria = this.tarea.categoria;
          this.completada = this.tarea.completada;
          this.imagen = this.tarea.imagen ?? null;
          this.avatar = this.tarea.avatar ?? null;
        }
        this.cargando.set(false);
      });
    });
  }

  get enlaceMapa(): string {
    const u = this.tareaActual()?.ubicacion;
    if (!u) return '';
    return `https://www.openstreetmap.org/?mlat=${u.latitud}&mlon=${u.longitud}#map=17/${u.latitud}/${u.longitud}`;
  }

  get ubicacionPrecisa(): boolean {
    const u = this.tareaActual()?.ubicacion;
    return !!u && esUbicacionPrecisa(u.precision);
  }

  /** Registra (o actualiza) la ubicación de la tarea con la posición actual. */
  async registrarUbicacion(): Promise<void> {
    if (!this.tarea || this.obteniendoUbicacion()) return;
    this.obteniendoUbicacion.set(true);
    try {
      const ubicacion = await this.ubicacionService.obtenerUbicacionActual();
      this.tareasService.establecerUbicacion(this.tarea.id, ubicacion);
      this.mostrarToast('Ubicación registrada');
      const direccion = await this.geocodificacion.obtenerDireccion(ubicacion.latitud, ubicacion.longitud);
      if (direccion) this.tareasService.establecerDireccion(this.tarea.id, direccion);
    } catch (error) {
      if (!(error instanceof PermisoCanceladoError)) {
        this.mostrarToast(mensajeDeError(error, 'No se pudo obtener la ubicación'));
      }
    } finally {
      this.obteniendoUbicacion.set(false);
    }
  }

  get hayCambios(): boolean {
    const t = this.tarea;
    if (!t) return false;
    return (
      this.titulo.trim() !== t.titulo ||
      this.descripcion.trim() !== t.descripcion ||
      this.prioridad !== t.prioridad ||
      this.categoria !== t.categoria ||
      this.completada !== t.completada ||
      (this.imagen ?? null) !== (t.imagen ?? null) ||
      (this.avatar ?? null) !== (t.avatar ?? null)
    );
  }

  guardar(): void {
    if (!this.tarea || !this.titulo.trim()) return;
    const seCompleta = this.completada && !this.tarea.completada;

    this.tareasService.editar(this.tarea.id, {
      titulo: this.titulo,
      descripcion: this.descripcion,
      prioridad: this.prioridad,
      categoria: this.categoria,
      completada: this.completada,
      imagen: this.imagen ?? null,
      avatar: this.avatar ?? null,
    });

    const comida = seCompleta ? this.mascota.alimentar(this.tarea.id, this.prioridad) : null;
    this.mostrarToast(
      comida ? `Cambios guardados. ${this.mascota.nombre()} ganó ${comida.xpGanada} XP` : 'Cambios guardados'
    );
    this.navCtrl.navigateBack('/home');
  }

  restablecer(): void {
    if (!this.tarea) return;
    this.titulo = this.tarea.titulo;
    this.descripcion = this.tarea.descripcion;
    this.prioridad = this.tarea.prioridad;
    this.categoria = this.tarea.categoria;
    this.completada = this.tarea.completada;
    this.imagen = this.tarea.imagen ?? null;
    this.avatar = this.tarea.avatar ?? null;
  }

  async confirmarEliminar(): Promise<void> {
    const tarea = this.tarea;
    if (!tarea) return;

    const alerta = await this.alertCtrl.create({
      header: 'Eliminar tarea',
      message: `¿Seguro que quieres eliminar "${tarea.titulo}"?`,
      cssClass: 'alerta-pastel',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: () => {
            this.tareasService.eliminar(tarea.id);
            this.mostrarToast('Tarea eliminada');
            this.navCtrl.navigateBack('/home');
          },
        },
      ],
    });
    await alerta.present();
  }

  volver(): void {
    this.navCtrl.navigateBack('/home');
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
