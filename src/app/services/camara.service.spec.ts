import { TestBed } from '@angular/core/testing';
import { AlertController } from '@ionic/angular';

import { ErrorCamara, PermisoDenegadoError } from '../core/errores';
import { CAMARA, GEOLOCALIZACION, PREFERENCIAS } from '../core/plugins';
import {
  IMAGEN_VALIDA, crearAlertasSimuladas, crearCamaraSimulada, crearGpsSimulado, crearPreferenciasEnMemoria
} from '../testing/simulados';

import { CamaraService, TAMANO_MAXIMO_FOTO, esCancelacion } from './camara.service';
import { ImagenesService } from './imagenes.service';

describe('CamaraService (captura de imágenes)', () => {
  function configurar(permiso = 'granted', imagenProcesada: string = IMAGEN_VALIDA) {
    const camara = crearCamaraSimulada(permiso);
    const imagenes = { comprimir: vi.fn(async () => imagenProcesada) };
    TestBed.configureTestingModule({
      providers: [
        { provide: CAMARA, useValue: camara },
        { provide: GEOLOCALIZACION, useValue: crearGpsSimulado() },
        { provide: PREFERENCIAS, useValue: crearPreferenciasEnMemoria().plugin },
        { provide: AlertController, useValue: crearAlertasSimuladas().controlador },
        { provide: ImagenesService, useValue: imagenes },
      ],
    });
    return { servicio: TestBed.inject(CamaraService), camara, imagenes };
  }

  it('toma una foto con la cámara trasera, sin guardarla en la galería', async () => {
    const { servicio, camara } = configurar();
    await servicio.tomarFoto();
    expect(camara.takePhoto).toHaveBeenCalledWith(
      expect.objectContaining({ saveToGallery: false, cameraDirection: 'REAR', correctOrientation: true, quality: 70 }),
    );
  });

  it('devuelve la foto reducida a 640 px y en formato válido', async () => {
    const { servicio, imagenes } = configurar();
    const foto = await servicio.tomarFoto();
    expect(imagenes.comprimir).toHaveBeenCalledWith('blob:foto-de-prueba', 640, 0.8);
    expect(foto).toBe(IMAGEN_VALIDA);
  });

  it('usa la miniatura en base64 si no hay ruta web (dispositivo nativo)', async () => {
    const { servicio, camara, imagenes } = configurar();
    camara.takePhoto.mockResolvedValueOnce({ type: 0, saved: false, thumbnail: 'QUJD' } as never);
    await servicio.tomarFoto();
    expect(imagenes.comprimir).toHaveBeenCalledWith('data:image/jpeg;base64,QUJD', 640, 0.8);
  });

  it('devuelve null si la persona cierra la cámara sin tomar la foto', async () => {
    const { servicio, camara } = configurar();
    camara.takePhoto.mockRejectedValueOnce(new Error('User cancelled photos app'));
    await expect(servicio.tomarFoto()).resolves.toBeNull();
  });

  it('no abre la cámara si el permiso está bloqueado', async () => {
    const { servicio, camara } = configurar('denied');
    await expect(servicio.tomarFoto()).rejects.toBeInstanceOf(PermisoDenegadoError);
    expect(camara.takePhoto).not.toHaveBeenCalled();
  });

  it('detecta cuando el navegador niega el acceso a la cámara', async () => {
    const { servicio, camara } = configurar();
    camara.takePhoto.mockRejectedValueOnce(new Error('NotAllowedError: Permission denied'));
    await expect(servicio.tomarFoto()).rejects.toBeInstanceOf(PermisoDenegadoError);
  });

  it('rechaza un resultado que no es una imagen', async () => {
    const { servicio } = configurar('granted', 'data:text/html;base64,PHNjcmlwdD4=');
    await expect(servicio.tomarFoto()).rejects.toBeInstanceOf(ErrorCamara);
  });

  it('rechaza una imagen demasiado grande', async () => {
    const enorme = 'data:image/jpeg;base64,' + 'A'.repeat(Math.ceil((TAMANO_MAXIMO_FOTO * 4) / 3) + 8);
    const { servicio } = configurar('granted', enorme);
    await expect(servicio.tomarFoto()).rejects.toThrow('demasiado grande');
  });

  it('informa un error si la cámara no entrega ninguna imagen', async () => {
    const { servicio, camara } = configurar();
    camara.takePhoto.mockResolvedValueOnce({ type: 0, saved: false } as never);
    await expect(servicio.tomarFoto()).rejects.toThrow('no entregó ninguna imagen');
  });

  it('elige una foto de la galería', async () => {
    const { servicio, camara } = configurar();
    await expect(servicio.elegirDeGaleria()).resolves.toBe(IMAGEN_VALIDA);
    expect(camara.chooseFromGallery).toHaveBeenCalledWith(expect.objectContaining({ allowMultipleSelection: false }));
  });

  it('devuelve null si no se eligió ninguna foto de la galería', async () => {
    const { servicio, camara } = configurar();
    camara.chooseFromGallery.mockResolvedValueOnce({ results: [] } as never);
    await expect(servicio.elegirDeGaleria()).resolves.toBeNull();
  });

  it('reconoce los mensajes de cancelación', () => {
    expect(esCancelacion(new Error('User cancelled photos app'))).toBe(true);
    expect(esCancelacion(new Error('Camera error'))).toBe(false);
  });
});
