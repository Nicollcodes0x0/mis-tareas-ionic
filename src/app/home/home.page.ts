import { DatePipe } from '@angular/common';
import type { OnDestroy} from '@angular/core';
import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
  IonCard, IonCardContent, IonItem, IonInput, IonSelect, IonSelectOption,
  IonButton, IonIcon, IonList, IonLabel, IonCheckbox, IonSearchbar,
  IonSegment, IonSegmentButton, IonChip, IonToggle, IonSpinner, IonBadge,
  AlertController, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addCircle, createOutline, trashOutline, sparklesOutline, checkmarkDoneOutline,
  timeOutline, listOutline, schoolOutline, briefcaseOutline, heartOutline,
  homeOutline, flagOutline, sunnyOutline, moonOutline, partlySunnyOutline,
  chevronForwardOutline, trophyOutline, locationOutline, cloudDoneOutline,
  cloudUploadOutline, cloudOfflineOutline, syncOutline, downloadOutline, alertCircleOutline
} from 'ionicons/icons';

import { AvatarTareaComponent } from '../components/avatar-tarea/avatar-tarea.component';
import { MascotaComponent } from '../components/mascota/mascota.component';
import { SelectorImagenComponent } from '../components/selector-imagen/selector-imagen.component';
import { PermisoCanceladoError, mensajeDeError } from '../core/errores';
import { SaltoDirective } from '../directives/salto.directive';
import { AlmacenamientoService } from '../services/almacenamiento.service';
import { GeocodificacionService } from '../services/geocodificacion.service';
import { MascotaService } from '../services/mascota.service';
import { SincronizacionService } from '../services/sincronizacion.service';
import type { Categoria, Prioridad, Tarea} from '../services/tareas.service';
import {
  CATEGORIAS, PRIORIDADES, TareasService
} from '../services/tareas.service';
import { UbicacionService } from '../services/ubicacion.service';

/** Colores de las piezas de confeti de la celebración. */
const COLORES_CONFETI = ['#ffb9d0', '#a8e6c1', '#ffd89a', '#d9c8f0', '#bde3f7', '#ffc8a8'];

type Filtro = 'todas' | 'pendientes' | 'completadas';

@Component({
  selector: 'app-home',
  templateUrl: 'home.page.html',
  styleUrls: ['home.page.scss'],
  imports: [
    FormsModule, DatePipe, RouterLink,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
    IonCard, IonCardContent, IonItem, IonInput, IonSelect, IonSelectOption,
    IonButton, IonIcon, IonList, IonLabel, IonCheckbox, IonSearchbar,
    IonSegment, IonSegmentButton, IonChip, IonToggle, IonSpinner, IonBadge,
    AvatarTareaComponent, SelectorImagenComponent, MascotaComponent, SaltoDirective
  ],
})
export class HomePage implements OnDestroy {
  private readonly tareasService = inject(TareasService);
  private readonly alertCtrl = inject(AlertController);
  private readonly toastCtrl = inject(ToastController);
  private readonly ubicacionService = inject(UbicacionService);
  private readonly geocodificacion = inject(GeocodificacionService);
  private readonly almacen = inject(AlmacenamientoService);
  readonly sincronizacion = inject(SincronizacionService);
  readonly mascota = inject(MascotaService);

  readonly prioridades = PRIORIDADES;
  readonly categorias = CATEGORIAS;

  // ---------- Formulario ----------
  titulo = '';
  descripcion = '';
  prioridad: Prioridad = 'media';
  categoria: Categoria = 'estudio';
  imagen: string | null | undefined = null;
  avatar: string | null | undefined = null;
  readonly registrarUbicacion = signal(true);
  readonly guardando = signal(false);

  // ---------- Celebración ----------
  readonly celebrando = signal(false);
  readonly confeti = Array.from({ length: 36 }, (_, i) => ({
    izquierda: Math.round(Math.random() * 100),
    retraso: Math.round(Math.random() * 600),
    duracion: 1600 + Math.round(Math.random() * 1200),
    giro: Math.round(Math.random() * 360),
    color: COLORES_CONFETI[i % COLORES_CONFETI.length],
    redondo: i % 3 === 0,
  }));
  private temporizadorCelebracion?: ReturnType<typeof setTimeout>;

  // ---------- Búsqueda y filtros ----------
  readonly busqueda = signal('');
  readonly filtro = signal<Filtro>('todas');

  // ---------- Datos del servicio ----------
  readonly total = this.tareasService.total;
  readonly completadas = this.tareasService.completadas;
  readonly pendientes = this.tareasService.pendientes;
  readonly porcentaje = computed(() => Math.round(this.tareasService.progreso() * 100));

  /** Largo del círculo de progreso (2 * PI * radio). */
  readonly circunferencia = 2 * Math.PI * 34;
  readonly desfaseCirculo = computed(
    () => this.circunferencia * (1 - this.tareasService.progreso())
  );

  readonly tareasVisibles = computed(() => {
    const texto = this.busqueda().trim().toLowerCase();
    return this.tareasService.tareas().filter(t => {
      const cumpleFiltro =
        this.filtro() === 'todas' ||
        (this.filtro() === 'pendientes' && !t.completada) ||
        (this.filtro() === 'completadas' && t.completada);
      const cumpleBusqueda =
        !texto ||
        t.titulo.toLowerCase().includes(texto) ||
        t.descripcion.toLowerCase().includes(texto);
      return cumpleFiltro && cumpleBusqueda;
    });
  });

  readonly saludo = this.calcularSaludo();
  readonly fechaHoy = new Intl.DateTimeFormat('es-CL', {
    weekday: 'long', day: 'numeric', month: 'long',
  }).format(new Date());

  constructor() {
    addIcons({
      addCircle, createOutline, trashOutline, sparklesOutline, checkmarkDoneOutline,
      timeOutline, listOutline, schoolOutline, briefcaseOutline, heartOutline,
      homeOutline, flagOutline, sunnyOutline, moonOutline, partlySunnyOutline,
      chevronForwardOutline, trophyOutline, locationOutline, cloudDoneOutline,
      cloudUploadOutline, cloudOfflineOutline, syncOutline, downloadOutline, alertCircleOutline
    });

    void this.almacen.leer<boolean>('registrar-ubicacion', true).then(valor => this.registrarUbicacion.set(valor !== false));

    // Avisa si se recuperaron tareas de la versión anterior de la app.
    effect(() => {
      const recuperadas = this.tareasService.tareasRecuperadas();
      if (recuperadas > 0) {
        void this.mostrarToast(`Se recuperaron ${recuperadas} tarea(s) de la versión anterior`);
        this.tareasService.tareasRecuperadas.set(0);
      }
    });
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizadorCelebracion);
  }

  // ---------- Acciones ----------
  /**
   * Guarda la tarea. Si está activada la opción, primero registra la ubicación con el GPS.
   * Si el GPS falla o se niega el permiso, la tarea se guarda igual, sin ubicación.
   */
  async guardar(): Promise<void> {
    if (!this.titulo.trim() || this.guardando()) return;
    this.guardando.set(true);

    let ubicacion = null;
    let avisoUbicacion = '';
    if (this.registrarUbicacion()) {
      try {
        ubicacion = await this.ubicacionService.obtenerUbicacionActual();
      } catch (error) {
        if (!(error instanceof PermisoCanceladoError)) {
          avisoUbicacion = mensajeDeError(error, 'No se pudo obtener la ubicación');
        }
      }
    }

    const tarea = this.tareasService.agregar({
      titulo: this.titulo,
      descripcion: this.descripcion,
      prioridad: this.prioridad,
      categoria: this.categoria,
      imagen: this.imagen,
      avatar: this.avatar,
      ubicacion,
    });

    this.limpiarFormulario();
    this.filtro.set('todas');
    this.guardando.set(false);
    void this.mostrarToast(
      avisoUbicacion ? `Tarea guardada sin ubicación: ${avisoUbicacion}` : 'Tarea agregada correctamente',
      avisoUbicacion ? 2600 : 1600,
    );

    // Dato adicional: la dirección se busca después, sin hacer esperar a la persona.
    if (ubicacion) {
      const direccion = await this.geocodificacion.obtenerDireccion(ubicacion.latitud, ubicacion.longitud);
      if (direccion) this.tareasService.establecerDireccion(tarea.id, direccion);
    }
  }

  cambiarRegistroUbicacion(valor: boolean): void {
    this.registrarUbicacion.set(valor);
    void this.almacen.guardar('registrar-ubicacion', valor);
  }

  async sincronizarAhora(): Promise<void> {
    const resultado = await this.sincronizacion.sincronizar();
    const estado = this.sincronizacion.estado();
    if (estado === 'sincronizado') {
      void this.mostrarToast(`Sincronizado: ${this.sincronizacion.describir(resultado).toLowerCase()}`);
    } else {
      void this.mostrarToast(this.sincronizacion.mensaje(), 2600);
    }
  }

  get iconoSincronizacion(): string {
    const estado = this.sincronizacion.estado();
    if (estado === 'sin-conexion' || estado === 'error') return 'cloud-offline-outline';
    if (this.sincronizacion.pendientes() > 0) return 'cloud-upload-outline';
    return 'cloud-done-outline';
  }

  textoUbicacion(tarea: Tarea): string {
    const u = tarea.ubicacion;
    if (!u) return '';
    return u.direccion || `${u.latitud.toFixed(4)}, ${u.longitud.toFixed(4)}`;
  }

  alternar(tarea: Tarea): void {
    const seCompleta = !tarea.completada;
    this.tareasService.alternar(tarea.id);
    if (!seCompleta) return;

    const comida = this.mascota.alimentar(tarea.id, tarea.prioridad);

    if (this.pendientes() === 0) {
      this.celebrar();
    } else if (comida?.subioNivel) {
      this.mostrarToast(`${this.mascota.nombre()} subió al nivel ${comida.nivel}`);
    } else if (comida) {
      this.mostrarToast(`${this.mascota.nombre()} comió y ganó ${comida.xpGanada} XP`);
    } else {
      this.mostrarToast('Muy bien, una tarea menos');
    }
  }

  /** Muestra la animación de confeti cuando se completan todas las tareas. */
  celebrar(): void {
    clearTimeout(this.temporizadorCelebracion);
    this.celebrando.set(true);
    this.temporizadorCelebracion = setTimeout(() => this.celebrando.set(false), 3200);
  }

  async confirmarEliminar(tarea: Tarea): Promise<void> {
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
          },
        },
      ],
    });
    await alerta.present();
  }

  async confirmarLimpiar(): Promise<void> {
    const alerta = await this.alertCtrl.create({
      header: 'Limpiar completadas',
      message: `Se eliminarán ${this.completadas()} tarea(s) completada(s).`,
      cssClass: 'alerta-pastel',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Limpiar',
          role: 'destructive',
          handler: () => {
            const cantidad = this.tareasService.limpiarCompletadas();
            this.mostrarToast(`${cantidad} tarea(s) eliminada(s)`);
          },
        },
      ],
    });
    await alerta.present();
  }

  cambiarFiltro(valor: unknown): void {
    this.filtro.set((valor as Filtro) ?? 'todas');
  }

  cambiarBusqueda(valor: string | null | undefined): void {
    this.busqueda.set(valor ?? '');
  }

  // ---------- Ayudas para la vista ----------
  etiquetaCategoria(valor: Categoria): string {
    return this.categorias.find(c => c.valor === valor)?.etiqueta ?? valor;
  }

  iconoCategoria(valor: Categoria): string {
    return this.categorias.find(c => c.valor === valor)?.icono ?? 'list-outline';
  }

  get iconoSaludo(): string {
    const hora = new Date().getHours();
    if (hora < 12) return 'sunny-outline';
    if (hora < 20) return 'partly-sunny-outline';
    return 'moon-outline';
  }

  get mensajeVacio(): string {
    if (this.busqueda().trim()) return 'No encontramos tareas con esa búsqueda';
    if (this.filtro() === 'pendientes' && this.total()) return 'No tienes tareas pendientes';
    if (this.filtro() === 'completadas' && this.total()) return 'Aún no completas ninguna tarea';
    return 'Tu lista está vacía';
  }

  // ---------- Utilidades ----------
  private limpiarFormulario(): void {
    this.titulo = '';
    this.descripcion = '';
    this.prioridad = 'media';
    this.categoria = 'estudio';
    this.imagen = null;
    this.avatar = null;
  }

  private calcularSaludo(): string {
    const hora = new Date().getHours();
    if (hora < 12) return 'Buenos días';
    if (hora < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  private async mostrarToast(message: string, duracion = 1600): Promise<void> {
    const toast = await this.toastCtrl.create({
      message,
      duration: duracion,
      position: 'bottom',
      cssClass: 'toast-pastel',
    });
    await toast.present();
  }
}
