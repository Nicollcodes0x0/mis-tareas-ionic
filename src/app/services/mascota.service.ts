import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';

import { AlmacenamientoService } from './almacenamiento.service';
import { AuthService } from './auth.service';
import type { Prioridad } from './tareas.service';

export type Animo = 'feliz' | 'contento' | 'hambriento' | 'dormido';
export type Etapa = 'bebe' | 'joven' | 'adulto';

interface EstadoMascota {
  nombre: string;
  /** Energía guardada (0 a 100) en el momento indicado por "actualizado". */
  energia: number;
  xp: number;
  actualizado: number;
  totalComidas: number;
  /** Tareas que ya alimentaron a la mascota, para no contar dos veces la misma. */
  alimentadaCon: number[];
}

export interface ResultadoComida {
  xpGanada: number;
  subioNivel: boolean;
  nivel: number;
}

const CLAVE_HEREDADA = 'todo-list-mascota';
const CLAVE_MIGRACION = 'migracion-mascota-version-1';
const claveMascota = (usuarioId: string) => `mascota_${usuarioId}`;

function estadoInicial(): EstadoMascota {
  return {
    nombre: 'Mochi',
    energia: 80,
    xp: 0,
    actualizado: Date.now(),
    totalComidas: 0,
    alimentadaCon: [],
  };
}
/** Energía que pierde la mascota por cada hora sin completar tareas. */
const PERDIDA_POR_HORA = 4;
const ENERGIA_POR_COMIDA = 25;
const XP_POR_NIVEL = 100;
const XP_POR_PRIORIDAD: Record<Prioridad, number> = { alta: 30, media: 20, baja: 15 };

export const ETAPAS: Record<Etapa, string> = {
  bebe: 'Bebé',
  joven: 'Joven',
  adulto: 'Adulta',
};

/**
 * Servicio de la mascota virtual.
 * Las tareas completadas la alimentan; con el tiempo pierde energía.
 * Su estado se guarda en localStorage, igual que las tareas.
 */
@Injectable({
  providedIn: 'root',
})
export class MascotaService {
  private readonly almacen = inject(AlmacenamientoService);
  private readonly auth = inject(AuthService);
  private readonly _estado = signal<EstadoMascota>(estadoInicial());
  private usuarioId: string | null = null;

  /** Hora actual, actualizada cada minuto para recalcular la energía. */
  private readonly ahora = signal(Date.now());

  /** Momento de la última comida o caricia, para disparar animaciones. */
  readonly ultimaComida = signal(0);
  readonly ultimaCaricia = signal(0);

  readonly nombre = computed(() => this._estado().nombre);
  readonly totalComidas = computed(() => this._estado().totalComidas);

  readonly energia = computed(() => {
    const estado = this._estado();
    const horas = Math.max(0, this.ahora() - estado.actualizado) / 3_600_000;
    return Math.round(Math.min(100, Math.max(0, estado.energia - horas * PERDIDA_POR_HORA)));
  });

  readonly nivel = computed(() => Math.floor(this._estado().xp / XP_POR_NIVEL) + 1);
  readonly xpDelNivel = computed(() => this._estado().xp % XP_POR_NIVEL);
  readonly xpPorNivel = XP_POR_NIVEL;

  readonly etapa = computed<Etapa>(() => {
    const nivel = this.nivel();
    if (nivel >= 5) return 'adulto';
    if (nivel >= 3) return 'joven';
    return 'bebe';
  });

  readonly animo = computed<Animo>(() => {
    const energia = this.energia();
    if (energia >= 70) return 'feliz';
    if (energia >= 40) return 'contento';
    if (energia >= 15) return 'hambriento';
    return 'dormido';
  });

  readonly mensaje = computed(() => {
    const nombre = this.nombre();
    switch (this.animo()) {
      case 'feliz': return `${nombre} está feliz y llena de energía`;
      case 'contento': return `${nombre} está tranquila, pero le vendría bien otra tarea`;
      case 'hambriento': return `${nombre} tiene hambre. Completa una tarea para alimentarla`;
      default: return `${nombre} se quedó dormida por falta de energía. Despiértala completando una tarea`;
    }
  });

  constructor() {
    // Cada persona que inicia sesión tiene su propia mascota.
    effect(() => {
      const usuario = this.auth.usuario();
      untracked(() => void this.cargar(usuario?.id ?? null));
    });
    setInterval(() => this.ahora.set(Date.now()), 60_000);
  }

  /**
   * Alimenta a la mascota con una tarea completada.
   * Devuelve null si esa tarea ya la había alimentado antes.
   */
  alimentar(tareaId: number, prioridad: Prioridad): ResultadoComida | null {
    const estado = this._estado();
    if (estado.alimentadaCon.includes(tareaId)) return null;

    const nivelAnterior = this.nivel();
    const xpGanada = XP_POR_PRIORIDAD[prioridad] ?? 20;
    const ahora = Date.now();

    this.guardar({
      ...estado,
      energia: Math.min(100, this.energia() + ENERGIA_POR_COMIDA),
      xp: estado.xp + xpGanada,
      actualizado: ahora,
      totalComidas: estado.totalComidas + 1,
      alimentadaCon: [...estado.alimentadaCon, tareaId].slice(-500),
    });

    this.ahora.set(ahora);
    this.ultimaComida.set(ahora);

    return { xpGanada, subioNivel: this.nivel() > nivelAnterior, nivel: this.nivel() };
  }

  acariciar(): void {
    this.ultimaCaricia.set(Date.now());
  }

  renombrar(nombre: string): void {
    const limpio = nombre.trim().slice(0, 20);
    if (!limpio) return;
    this.guardar({ ...this._estado(), nombre: limpio });
  }

  // ---------- Persistencia ----------
  private guardar(estado: EstadoMascota): void {
    this._estado.set(estado);
    if (!this.usuarioId) return;
    this.almacen.guardarSeguro(claveMascota(this.usuarioId), estado, this.usuarioId).catch(() => {
      // Si no se puede guardar, la mascota sigue funcionando en memoria.
    });
  }

  private async cargar(usuarioId: string | null): Promise<void> {
    this.usuarioId = usuarioId;
    if (!usuarioId) {
      this._estado.set(estadoInicial());
      return;
    }
    const guardado = await this.almacen.leerSeguro<Partial<EstadoMascota> | null>(claveMascota(usuarioId), null, usuarioId);
    if (this.usuarioId !== usuarioId) return;
    if (guardado) {
      this._estado.set({ ...estadoInicial(), ...guardado });
      return;
    }
    // La primera cuenta conserva la mascota de la versión anterior de la app.
    let estado = estadoInicial();
    if (!(await this.almacen.leer<boolean>(CLAVE_MIGRACION, false))) {
      await this.almacen.guardar(CLAVE_MIGRACION, true);
      const anterior = this.almacen.leerHeredado<Partial<EstadoMascota>>(CLAVE_HEREDADA);
      if (anterior) {
        estado = { ...estado, ...anterior };
        this.almacen.eliminarHeredado(CLAVE_HEREDADA);
      }
    }
    this.guardar(estado);
  }
}
