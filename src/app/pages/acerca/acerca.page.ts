import { Component, inject } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
  IonCard, IonCardContent, IonList, IonItem, IonLabel, IonIcon
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  addCircleOutline, createOutline, trashOutline, searchOutline, funnelOutline,
  saveOutline, flagOutline, pricetagOutline, checkmarkDoneCircle, pawOutline, imageOutline, downloadOutline,
  cameraOutline, locationOutline, cloudOutline, personOutline, shieldCheckmarkOutline, lockClosedOutline, bugOutline
} from 'ionicons/icons';

import { TareasService } from '../../services/tareas.service';

@Component({
  selector: 'app-acerca',
  templateUrl: './acerca.page.html',
  styleUrls: ['./acerca.page.scss'],
  imports: [
    IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
    IonCard, IonCardContent, IonList, IonItem, IonLabel, IonIcon
  ],
})
export class AcercaPage {
  private readonly tareasService = inject(TareasService);

  readonly total = this.tareasService.total;
  readonly completadas = this.tareasService.completadas;

  readonly funciones = [
    { icono: 'add-circle-outline', titulo: 'Agregar tareas', detalle: 'Con título, descripción, prioridad y categoría' },
    { icono: 'create-outline', titulo: 'Editar tareas', detalle: 'En una página de detalle con navegación' },
    { icono: 'trash-outline', titulo: 'Eliminar tareas', detalle: 'Con confirmación para evitar errores' },
    { icono: 'search-outline', titulo: 'Buscar', detalle: 'Por título o descripción en tiempo real' },
    { icono: 'funnel-outline', titulo: 'Filtrar', detalle: 'Todas, pendientes o completadas' },
    { icono: 'flag-outline', titulo: 'Prioridades', detalle: 'Alta, media y baja con colores' },
    { icono: 'pricetag-outline', titulo: 'Categorías', detalle: 'Estudio, trabajo, personal y hogar' },
    { icono: 'paw-outline', titulo: 'Mascota virtual', detalle: 'Se alimenta y evoluciona con las tareas completadas' },
    { icono: 'camera-outline', titulo: 'Cámara', detalle: 'Toma una foto y adjúntala a la tarea' },
    { icono: 'location-outline', titulo: 'Ubicación GPS', detalle: 'Registra dónde se creó cada tarea y su dirección' },
    { icono: 'cloud-outline', titulo: 'Sincronización', detalle: 'Respaldo en un servidor y trabajo sin conexión' },
    { icono: 'download-outline', titulo: 'Importación', detalle: 'Trae tareas desde una API externa' },
    { icono: 'person-outline', titulo: 'Firebase Authentication', detalle: 'Cuentas seguras con verificación de correo' },
    { icono: 'lock-closed-outline', titulo: 'Datos cifrados', detalle: 'Tareas y fotos protegidas con AES-256 en el dispositivo' },
    { icono: 'bug-outline', titulo: 'Diagnóstico', detalle: 'Registro de eventos y métricas para depurar en el emulador' },
    { icono: 'shield-checkmark-outline', titulo: 'Permisos claros', detalle: 'Explica para qué se usa cada permiso' },
    { icono: 'save-outline', titulo: 'Almacenamiento local', detalle: 'Capacitor Preferences, funciona sin internet' },
  ];

  readonly tecnologias = [
    'Ionic 9', 'Angular 22', 'Capacitor 8', 'TypeScript', 'Node.js', 'SCSS', 'Firebase Authentication',
    'Web Crypto (AES-GCM)', 'Android Emulator', 'Vitest', 'Jest', 'Appium', 'Playwright', 'json-server',
  ];

  constructor() {
    addIcons({
      addCircleOutline, createOutline, trashOutline, searchOutline, funnelOutline,
      saveOutline, flagOutline, pricetagOutline, checkmarkDoneCircle, pawOutline, imageOutline, downloadOutline,
      cameraOutline, locationOutline, cloudOutline, personOutline, shieldCheckmarkOutline, lockClosedOutline, bugOutline
    });
  }
}
