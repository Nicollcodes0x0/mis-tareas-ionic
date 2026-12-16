import { Injectable, computed, signal } from '@angular/core';

export interface MedicionPeticion {
  metodo: string;
  url: string;
  estado: number;
  duracion: number;
  fecha: string;
}

export interface ResumenRendimiento {
  arranqueMs: number | null;
  operaciones: Record<string, number>;
  peticiones: number;
  promedioPeticionMs: number | null;
  peticionMasLentaMs: number | null;
  tareasLargas: number;
  tareaLargaMaximaMs: number;
  memoriaMb: number | null;
}

/** Una tarea del hilo principal que dura más de 50 ms congela la interfaz (definición de la W3C). */
export const UMBRAL_TAREA_LARGA_MS = 50;
const MAXIMO_PETICIONES = 30;

/**
 * Mide el rendimiento de la app para detectar problemas en el emulador:
 * tiempo de arranque, duración de operaciones, tiempos de respuesta de las APIs,
 * tareas largas que congelan la pantalla y memoria usada.
 * El resumen queda disponible en window.__misTareas para las pruebas con Appium.
 */
@Injectable({
  providedIn: 'root',
})
export class RendimientoService {
  readonly arranqueMs = signal<number | null>(null);
  readonly operaciones = signal<Record<string, number>>({});
  readonly peticiones = signal<MedicionPeticion[]>([]);
  readonly tareasLargas = signal<number[]>([]);

  readonly resumen = computed<ResumenRendimiento>(() => {
    const peticiones = this.peticiones();
    const duraciones = peticiones.map(p => p.duracion);
    const largas = this.tareasLargas();
    return {
      arranqueMs: this.arranqueMs(),
      operaciones: this.operaciones(),
      peticiones: peticiones.length,
      promedioPeticionMs: duraciones.length ? Math.round(duraciones.reduce((a, b) => a + b, 0) / duraciones.length) : null,
      peticionMasLentaMs: duraciones.length ? Math.max(...duraciones) : null,
      tareasLargas: largas.length,
      tareaLargaMaximaMs: largas.length ? Math.max(...largas) : 0,
      memoriaMb: this.memoriaMb(),
    };
  });

  constructor() {
    this.observarTareasLargas();
    this.exponerParaPruebas();
  }

  /** Se llama cuando la app terminó de iniciar. */
  marcarArranque(): void {
    if (this.arranqueMs() === null && typeof performance !== 'undefined') {
      this.arranqueMs.set(Math.round(performance.now()));
    }
  }

  /** Mide cuánto tarda una operación asíncrona y guarda el último resultado con su nombre. */
  async medir<T>(nombre: string, operacion: () => Promise<T>): Promise<T> {
    const inicio = performance.now();
    try {
      return await operacion();
    } finally {
      this.registrarOperacion(nombre, performance.now() - inicio);
    }
  }

  registrarOperacion(nombre: string, duracionMs: number): void {
    this.operaciones.update(actual => ({ ...actual, [nombre]: Math.round(duracionMs) }));
  }

  registrarPeticion(medicion: MedicionPeticion): void {
    this.peticiones.update(lista => [medicion, ...lista].slice(0, MAXIMO_PETICIONES));
  }

  registrarTareaLarga(duracionMs: number): void {
    this.tareasLargas.update(lista => [...lista, Math.round(duracionMs)].slice(-100));
  }

  private memoriaMb(): number | null {
    const memoria = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    return memoria ? Math.round((memoria.usedJSHeapSize / 1024 / 1024) * 10) / 10 : null;
  }

  private observarTareasLargas(): void {
    if (typeof PerformanceObserver === 'undefined') return;
    if (!PerformanceObserver.supportedEntryTypes?.includes('longtask')) return;
    try {
      const observador = new PerformanceObserver(lista => {
        for (const entrada of lista.getEntries()) {
          if (entrada.duration >= UMBRAL_TAREA_LARGA_MS) this.registrarTareaLarga(entrada.duration);
        }
      });
      observador.observe({ type: 'longtask', buffered: true });
    } catch {
      // El navegador no permite observar tareas largas: no se mide.
    }
  }

  private exponerParaPruebas(): void {
    if (typeof window === 'undefined') return;
    const global = window as unknown as { __misTareas?: Record<string, unknown> };
    global.__misTareas = { ...(global.__misTareas ?? {}), rendimiento: () => this.resumen() };
  }
}
