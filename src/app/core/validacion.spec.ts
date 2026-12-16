import {
  capitalizar, esContrasenaSegura, esCorreoValido, esImagenDataUrl, esTareaRemotaValida,
  esTodoExterno, esUbicacionPrecisa, limpiarTexto, validarCoordenadas
} from './validacion';

describe('Validación de datos', () => {
  describe('limpiarTexto', () => {
    it('elimina etiquetas HTML y bloques de código para evitar inyección', () => {
      expect(limpiarTexto('<script>alert(1)</script>Hola <b>mundo</b>', 50)).toBe('Hola mundo');
      expect(limpiarTexto('<STYLE type="x">body{}</style >Texto', 50)).toBe('Texto');
      expect(limpiarTexto('<img src=x onerror=alert(1)>Foto', 50)).toBe('Foto');
    });

    it('colapsa espacios, quita caracteres de control y respeta el largo máximo', () => {
      expect(limpiarTexto('  uno \n\t dos\u0007  ', 50)).toBe('uno dos');
      expect(limpiarTexto('abcdefghij', 4)).toBe('abcd');
    });

    it('devuelve un texto vacío si el valor no es texto', () => {
      expect(limpiarTexto(42, 10)).toBe('');
      expect(limpiarTexto(null, 10)).toBe('');
    });
  });

  it('capitaliza la primera letra', () => {
    expect(capitalizar('delectus aut autem')).toBe('Delectus aut autem');
  });

  describe('validarCoordenadas', () => {
    it('acepta coordenadas válidas y las redondea a 6 decimales', () => {
      expect(validarCoordenadas(-33.43721094, -70.65060238, 12.6)).toEqual({
        latitud: -33.437211,
        longitud: -70.650602,
        precision: 13,
      });
    });

    it.each([
      ['latitud mayor a 90', 91, 10, 5],
      ['latitud menor a -90', -90.5, 10, 5],
      ['longitud fuera de rango', 10, 181, 5],
      ['valores no numéricos', '10', 10, 5],
      ['NaN', Number.NaN, 10, 5],
      ['infinito', Infinity, 10, 5],
      ['punto (0, 0) de una lectura vacía', 0, 0, 5],
      ['precisión negativa', 10, 10, -1],
      ['sin precisión', 10, 10, undefined],
    ])('rechaza %s', (_caso, latitud, longitud, precision) => {
      expect(validarCoordenadas(latitud, longitud, precision)).toBeNull();
    });

    it('acepta los límites exactos del rango', () => {
      expect(validarCoordenadas(90, 180, 0)).not.toBeNull();
      expect(validarCoordenadas(-90, -180, 0)).not.toBeNull();
    });
  });

  it('considera precisa una ubicación con margen de hasta 100 metros', () => {
    expect(esUbicacionPrecisa(100)).toBe(true);
    expect(esUbicacionPrecisa(101)).toBe(false);
  });

  it('valida imágenes en formato data URL', () => {
    expect(esImagenDataUrl('data:image/jpeg;base64,/9j/4AAQ')).toBe(true);
    expect(esImagenDataUrl('data:image/png;base64,iVBORw0KGgo=')).toBe(true);
    expect(esImagenDataUrl('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(esImagenDataUrl('javascript:alert(1)')).toBe(false);
  });

  it('valida correos y contraseñas seguras', () => {
    expect(esCorreoValido('nicoll@correo.cl')).toBe(true);
    expect(esCorreoValido('nicoll@correo')).toBe(false);
    expect(esContrasenaSegura('Clave1234')).toBe(true);
    expect(esContrasenaSegura('Corta1')).toBe(false);
    expect(esContrasenaSegura('SinNumeros')).toBe(false);
    expect(esContrasenaSegura('clave1234')).toBe(false);
    expect(esContrasenaSegura('CLAVE1234')).toBe(false);
  });

  describe('datos de APIs externas', () => {
    it('acepta una tarea válida de JSONPlaceholder', () => {
      expect(esTodoExterno({ userId: 1, id: 1, title: 'delectus aut autem', completed: false })).toBe(true);
    });

    it.each([
      ['sin título', { userId: 1, id: 1, title: '   ', completed: false }],
      ['id como texto', { userId: 1, id: '1', title: 'x', completed: false }],
      ['completed no booleano', { userId: 1, id: 1, title: 'x', completed: 'no' }],
      ['null', null],
    ])('rechaza una tarea externa %s', (_caso, valor) => {
      expect(esTodoExterno(valor)).toBe(false);
    });

    const remota = {
      id: 'abc',
      usuario: 'usuario-1',
      titulo: 'Comprar pan',
      descripcion: '',
      prioridad: 'alta',
      categoria: 'hogar',
      completada: false,
      ubicacion: { latitud: -33.4, longitud: -70.6, precision: 10 },
      creada: '2026-11-20T10:00:00.000Z',
      actualizada: '2026-11-20T10:00:00.000Z',
    };

    it('acepta una tarea válida del servidor', () => {
      expect(esTareaRemotaValida(remota)).toBe(true);
    });

    it('rechaza tareas del servidor con datos alterados', () => {
      expect(esTareaRemotaValida({ ...remota, prioridad: 'urgente' })).toBe(false);
      expect(esTareaRemotaValida({ ...remota, creada: 'ayer' })).toBe(false);
      expect(esTareaRemotaValida({ ...remota, ubicacion: { latitud: 200, longitud: 0, precision: 1 } })).toBe(false);
      expect(esTareaRemotaValida({ ...remota, id: 5 })).toBe(false);
    });
  });
});
