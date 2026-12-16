import { TestBed } from '@angular/core/testing';

import { GEOLOCALIZACION } from '../core/plugins';
import { TareasService } from '../services/tareas.service';
import { proveedoresDePrueba } from '../testing/proveedores';
import { esperarCarga } from '../testing/simulados';

import { HomePage } from './home.page';

describe('HomePage', () => {
  async function crear() {
    await TestBed.configureTestingModule({ imports: [HomePage], providers: proveedoresDePrueba() }).compileComponents();
    const fixture = TestBed.createComponent(HomePage);
    const tareas = TestBed.inject(TareasService);
    await esperarCarga(tareas);
    return { fixture, componente: fixture.componentInstance, tareas };
  }

  it('se crea', async () => {
    const { componente } = await crear();
    expect(componente).toBeTruthy();
  });

  it('guarda la tarea con la ubicación del GPS y limpia el formulario', async () => {
    const { componente, tareas } = await crear();
    componente.registrarUbicacion.set(true);
    componente.titulo = 'Ir al gimnasio';
    componente.descripcion = 'Piernas';
    const promesa = componente.guardar();
    await vi.waitFor(() => expect(tareas.total()).toBe(1));
    expect(tareas.tareas()[0].ubicacion).toMatchObject({ latitud: -33.437211, longitud: -70.650602 });
    expect(componente.titulo).toBe('');
    void promesa;
  });

  it('guarda la tarea igual si el GPS falla', async () => {
    const { componente, tareas } = await crear();
    const gps = TestBed.inject(GEOLOCALIZACION) as unknown as { getCurrentPosition: ReturnType<typeof vi.fn> };
    gps.getCurrentPosition.mockRejectedValueOnce({ code: 3, message: 'Timeout expired' });
    componente.registrarUbicacion.set(true);
    componente.titulo = 'Sin GPS';
    await componente.guardar();
    expect(tareas.tareas()[0]).toMatchObject({ titulo: 'Sin GPS', ubicacion: null });
  });

  it('no usa el GPS si la persona desactivó la opción', async () => {
    const { componente } = await crear();
    const gps = TestBed.inject(GEOLOCALIZACION) as unknown as { getCurrentPosition: ReturnType<typeof vi.fn> };
    componente.registrarUbicacion.set(false);
    componente.titulo = 'Privada';
    await componente.guardar();
    expect(gps.getCurrentPosition).not.toHaveBeenCalled();
  });
});
