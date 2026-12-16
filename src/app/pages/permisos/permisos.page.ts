import { Component, inject } from '@angular/core';
import type { ViewWillEnter
} from '@ionic/angular';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
  IonCard, IonCardContent, IonButton, IonIcon
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cameraOutline, locationOutline, shieldCheckmarkOutline, lockClosedOutline,
  phonePortraitOutline, cloudOutline, refreshOutline
} from 'ionicons/icons';

import { PermisoCanceladoError, PermisoDenegadoError } from '../../core/errores';
import type { EstadoPermiso, TipoPermiso } from '../../services/permisos.service';
import { INFO_PERMISOS, PermisosService } from '../../services/permisos.service';

@Component({
  selector: 'app-permisos',
  templateUrl: './permisos.page.html',
  styleUrls: ['./permisos.page.scss'],
  imports: [
    IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
    IonCard, IonCardContent, IonButton, IonIcon
  ],
})
export class PermisosPage implements ViewWillEnter {
  readonly permisos = inject(PermisosService);
  readonly tipos: { tipo: TipoPermiso; icono: string }[] = [
    { tipo: 'camara', icono: 'camera-outline' },
    { tipo: 'ubicacion', icono: 'location-outline' },
  ];
  readonly info = INFO_PERMISOS;

  readonly textos: Record<EstadoPermiso, string> = {
    concedido: 'Permitido',
    denegado: 'Bloqueado',
    preguntar: 'Se pedirá al usarlo',
    'no-disponible': 'No disponible',
  };

  constructor() {
    addIcons({
      cameraOutline, locationOutline, shieldCheckmarkOutline, lockClosedOutline,
      phonePortraitOutline, cloudOutline, refreshOutline
    });
  }

  ionViewWillEnter(): void {
    void this.permisos.refrescar();
  }

  async activar(tipo: TipoPermiso): Promise<void> {
    const estado = this.permisos.estados()[tipo];
    if (estado === 'denegado') {
      await this.permisos.mostrarComoActivar(tipo);
      return;
    }
    try {
      await this.permisos.asegurar(tipo);
    } catch (error) {
      if (!(error instanceof PermisoCanceladoError || error instanceof PermisoDenegadoError)) throw error;
    }
    await this.permisos.consultar(tipo);
  }
}
