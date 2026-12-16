import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
  IonCard, IonCardContent, IonItem, IonToggle, IonButton, IonIcon, IonSpinner,
  IonSegment, IonSegmentButton, IonLabel, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  cloudDoneOutline, cloudUploadOutline, cloudOfflineOutline, syncOutline, downloadOutline,
  serverOutline, wifiOutline, timeOutline, checkmarkCircleOutline, alertCircleOutline,
  informationCircleOutline, terminalOutline
} from 'ionicons/icons';

import { environment } from '../../../environments/environment';
import { mensajeDeError } from '../../core/errores';
import type { ResultadoImportacion } from '../../services/importacion.service';
import { ImportacionService } from '../../services/importacion.service';
import { SincronizacionService } from '../../services/sincronizacion.service';

@Component({
  selector: 'app-sincronizacion',
  templateUrl: './sincronizacion.page.html',
  styleUrls: ['./sincronizacion.page.scss'],
  imports: [
    DatePipe,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent,
    IonCard, IonCardContent, IonItem, IonToggle, IonButton, IonIcon, IonSpinner,
    IonSegment, IonSegmentButton, IonLabel
  ],
})
export class SincronizacionPage {
  readonly sincronizacion = inject(SincronizacionService);
  private readonly importacion = inject(ImportacionService);
  private readonly toastCtrl = inject(ToastController);

  readonly servidor = environment.api.sincronizacion;
  readonly apiImportacion = environment.api.importacion;
  readonly cantidades = [3, 5, 10];
  readonly cantidad = signal(5);
  readonly importando = signal(false);
  readonly resultadoImportacion = signal<ResultadoImportacion | null>(null);
  readonly errorImportacion = signal('');

  constructor() {
    addIcons({
      cloudDoneOutline, cloudUploadOutline, cloudOfflineOutline, syncOutline, downloadOutline,
      serverOutline, wifiOutline, timeOutline, checkmarkCircleOutline, alertCircleOutline,
      informationCircleOutline, terminalOutline
    });
  }

  get icono(): string {
    const estado = this.sincronizacion.estado();
    if (estado === 'sin-conexion' || estado === 'error') return 'cloud-offline-outline';
    if (this.sincronizacion.pendientes() > 0) return 'cloud-upload-outline';
    return 'cloud-done-outline';
  }

  get titulo(): string {
    switch (this.sincronizacion.estado()) {
      case 'sincronizando': return 'Sincronizando...';
      case 'sin-conexion': return 'Sin conexión';
      case 'error': return 'No se pudo sincronizar';
      case 'sincronizado': return this.sincronizacion.pendientes() ? 'Hay cambios por enviar' : 'Todo sincronizado';
      default: return this.sincronizacion.pendientes() ? 'Hay cambios por enviar' : 'Listo para sincronizar';
    }
  }

  cambiarCantidad(valor: unknown): void {
    const numero = Number(valor);
    if (this.cantidades.includes(numero)) this.cantidad.set(numero);
  }

  async sincronizar(): Promise<void> {
    const resultado = await this.sincronizacion.sincronizar();
    if (this.sincronizacion.estado() === 'sincronizado') {
      await this.mostrarToast(`Sincronizado: ${this.sincronizacion.describir(resultado).toLowerCase()}`);
    }
  }

  async importar(): Promise<void> {
    if (this.importando()) return;
    this.importando.set(true);
    this.errorImportacion.set('');
    this.resultadoImportacion.set(null);
    try {
      const resultado = await this.importacion.importar(this.cantidad());
      this.resultadoImportacion.set(resultado);
      this.sincronizacion.registrar('info', `Importación: ${resultado.importadas} tarea(s) nuevas`);
      await this.mostrarToast(
        resultado.importadas ? `Se importaron ${resultado.importadas} tarea(s)` : 'No había tareas nuevas para importar',
      );
    } catch (error) {
      this.errorImportacion.set(mensajeDeError(error, 'No se pudo importar'));
    } finally {
      this.importando.set(false);
    }
  }

  private async mostrarToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 1800, position: 'bottom', cssClass: 'toast-pastel' });
    await toast.present();
  }
}
