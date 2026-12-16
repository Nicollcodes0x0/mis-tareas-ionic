import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import type { BatteryInfo, DeviceInfo } from '@capacitor/device';
import type { ViewWillEnter
} from '@ionic/angular';
import {
  IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent, IonCard, IonCardContent,
  IonButton, IonIcon, IonSegment, IonSegmentButton, IonLabel, ToastController
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import {
  bugOutline, phonePortraitOutline, speedometerOutline, pulseOutline, copyOutline,
  trashOutline, refreshOutline, flashOutline, lockClosedOutline, wifiOutline
} from 'ionicons/icons';

import { DISPOSITIVO } from '../../core/plugins';
import { type NivelRegistro, RegistroService } from '../../core/registro';
import { RendimientoService } from '../../core/rendimiento';
import { AuthService } from '../../services/auth.service';
import { PermisosService } from '../../services/permisos.service';
import { SincronizacionService } from '../../services/sincronizacion.service';
import { TareasService } from '../../services/tareas.service';

type Filtro = 'todos' | 'error' | 'advertencia';

/**
 * Página de diagnóstico para depurar la app en el emulador o en un teléfono:
 * muestra el dispositivo (versión de Android, modelo, si es emulador), las métricas de rendimiento,
 * el estado de la conexión y los permisos, y el registro de eventos y errores.
 */
@Component({
  selector: 'app-diagnostico',
  templateUrl: './diagnostico.page.html',
  styleUrls: ['./diagnostico.page.scss'],
  imports: [
    DatePipe, DecimalPipe,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonMenuButton, IonContent, IonCard, IonCardContent,
    IonButton, IonIcon, IonSegment, IonSegmentButton, IonLabel
  ],
})
export class DiagnosticoPage implements ViewWillEnter {
  private readonly dispositivo = inject(DISPOSITIVO);
  private readonly toastCtrl = inject(ToastController);
  readonly registro = inject(RegistroService);
  readonly rendimiento = inject(RendimientoService);
  readonly permisos = inject(PermisosService);
  readonly sincronizacion = inject(SincronizacionService);
  readonly tareas = inject(TareasService);
  readonly auth = inject(AuthService);

  readonly info = signal<DeviceInfo | null>(null);
  readonly bateria = signal<BatteryInfo | null>(null);
  readonly filtro = signal<Filtro>('todos');
  readonly resumen = this.rendimiento.resumen;
  readonly operaciones = computed(() => Object.entries(this.resumen().operaciones));

  readonly entradas = computed(() => {
    const filtro = this.filtro();
    const lista = this.registro.entradas();
    return filtro === 'todos' ? lista : lista.filter(e => e.nivel === filtro);
  });
  readonly totalErrores = computed(() => this.registro.entradas().filter(e => e.nivel === 'error').length);

  readonly etiquetas: Record<NivelRegistro, string> = {
    depuracion: 'Depuración',
    info: 'Info',
    advertencia: 'Advertencia',
    error: 'Error',
  };

  readonly textosPermiso: Record<string, string> = {
    concedido: 'Permitido',
    denegado: 'Bloqueado',
    preguntar: 'Se pedirá al usarlo',
    'no-disponible': 'No disponible',
  };

  constructor() {
    addIcons({
      bugOutline, phonePortraitOutline, speedometerOutline, pulseOutline, copyOutline,
      trashOutline, refreshOutline, flashOutline, lockClosedOutline, wifiOutline
    });
  }

  ionViewWillEnter(): void {
    void this.actualizar();
  }

  async actualizar(): Promise<void> {
    try {
      this.info.set(await this.dispositivo.getInfo());
    } catch (error) {
      this.registro.advertencia('diagnostico', 'No se pudo leer la información del dispositivo', error);
    }
    try {
      this.bateria.set(await this.dispositivo.getBatteryInfo());
    } catch {
      this.bateria.set(null);
    }
    void this.permisos.refrescar();
  }

  cambiarFiltro(valor: unknown): void {
    this.filtro.set(valor === 'error' || valor === 'advertencia' ? valor : 'todos');
  }

  sistema(info: DeviceInfo): string {
    if (info.platform === 'web') return `Navegador (${info.operatingSystem})`;
    const nombre = info.platform === 'android' ? 'Android' : info.platform === 'ios' ? 'iOS' : info.operatingSystem;
    const api = info.androidSDKVersion ? ` · API ${info.androidSDKVersion}` : '';
    return `${nombre} ${info.osVersion}${api}`;
  }

  async copiar(): Promise<void> {
    const texto = this.registro.exportar() || 'Sin eventos registrados';
    try {
      await navigator.clipboard.writeText(texto);
      await this.mostrarToast('Registro copiado');
    } catch {
      // En algunos WebView no hay acceso al portapapeles: el registro también está en Logcat.
      console.info(`[MisTareas][diagnostico] Registro completo:\n${texto}`);
      await this.mostrarToast('No se pudo copiar: el registro se escribió en la consola (Logcat)');
    }
  }

  limpiar(): void {
    this.registro.limpiar();
  }

  /** Lanza un error a propósito para comprobar que el ManejadorErrores lo captura. */
  provocarError(): void {
    setTimeout(() => {
      throw new Error('Error de prueba lanzado desde la página Diagnóstico');
    });
  }

  private async mostrarToast(message: string): Promise<void> {
    const toast = await this.toastCtrl.create({ message, duration: 1800, position: 'bottom', cssClass: 'toast-pastel' });
    await toast.present();
  }
}
