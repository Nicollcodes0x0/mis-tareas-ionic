import { type BrowserContext, type Page, expect, test } from '@playwright/test';

/**
 * Pruebas de extremo a extremo en un navegador real (Chromium, vista de celular).
 * El GPS y la cámara se simulan con las herramientas del navegador, las APIs se interceptan
 * y las cuentas se crean en el emulador local de Firebase Authentication.
 */

const CONTRASENA = 'Clave1234';

const UBICACION = { latitude: -33.4372109, longitude: -70.6506023, accuracy: 15 };

interface TareaServidor {
  id: string;
  titulo: string;
  [clave: string]: unknown;
}

/** Simula el servidor de sincronización y las APIs externas. */
async function simularApis(page: Page): Promise<TareaServidor[]> {
  const servidor: TareaServidor[] = [];

  await page.route('http://localhost:3000/tareas**', async ruta => {
    const peticion = ruta.request();
    const id = new URL(peticion.url()).pathname.split('/')[2];
    if (peticion.method() === 'GET') return ruta.fulfill({ json: servidor });
    if (peticion.method() === 'POST') {
      const tarea = { ...peticion.postDataJSON(), id: `srv-${servidor.length + 1}` };
      servidor.push(tarea);
      return ruta.fulfill({ status: 201, json: tarea });
    }
    if (peticion.method() === 'PUT') {
      const indice = servidor.findIndex(t => t.id === id);
      if (indice < 0) return ruta.fulfill({ status: 404, json: {} });
      servidor[indice] = peticion.postDataJSON();
      return ruta.fulfill({ json: servidor[indice] });
    }
    if (peticion.method() === 'DELETE') {
      servidor.splice(servidor.findIndex(t => t.id === id), 1);
      return ruta.fulfill({ json: {} });
    }
    return ruta.fulfill({ status: 405 });
  });

  await page.route('https://nominatim.openstreetmap.org/reverse**', ruta =>
    ruta.fulfill({ json: { address: { road: 'Catedral', house_number: '1001', city: 'Santiago' } } }),
  );
  await page.route('https://jsonplaceholder.typicode.com/todos**', ruta =>
    ruta.fulfill({
      json: [
        { userId: 1, id: 1, title: 'delectus aut autem', completed: false },
        { userId: 1, id: 2, title: 'quis ut nam facilis', completed: true },
        { userId: 2, id: 3, title: 'fugiat veniam minus', completed: false },
      ],
    }),
  );
  await page.route('https://jsonplaceholder.typicode.com/users', ruta =>
    ruta.fulfill({ json: [{ id: 1, name: 'Leanne Graham' }, { id: 2, name: 'Ervin Howell' }] }),
  );
  return servidor;
}

/** Correo único por prueba: las pruebas corren en paralelo contra el mismo emulador de Firebase. */
function correoUnico(nombre: string): string {
  return `${nombre.toLowerCase()}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@correo.cl`;
}

async function crearCuenta(page: Page, nombre = 'Nicoll'): Promise<string> {
  const correo = correoUnico(nombre);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login/);
  await page.locator('ion-segment-button[value="registrar"]').click();
  await page.locator('ion-input[name="nombre"] input').fill(nombre);
  await page.locator('ion-input[name="correo"] input').fill(correo);
  await page.locator('ion-input[name="contrasena"] input').fill(CONTRASENA);
  await page.locator('ion-button[type="submit"]').click();
  await expect(page).toHaveURL(/\/home/);
  return correo;
}

/** Acepta la explicación previa a la solicitud de un permiso. */
async function aceptarExplicacion(page: Page): Promise<void> {
  const alerta = page.locator('ion-alert');
  await expect(alerta).toBeVisible();
  await alerta.getByRole('button', { name: 'Continuar' }).click();
}

async function escribirTarea(page: Page, titulo: string): Promise<void> {
  await page.locator('app-home ion-input').first().locator('input').fill(titulo);
}

async function concederGps(contexto: BrowserContext): Promise<void> {
  await contexto.grantPermissions(['geolocation']);
  await contexto.setGeolocation(UBICACION);
}

test('sin sesión, redirige al inicio de sesión', async ({ page }) => {
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login/);
});

test('registra la ubicación GPS al crear una tarea y obtiene su dirección', async ({ page, context }) => {
  await simularApis(page);
  await concederGps(context);
  await crearCuenta(page);

  await escribirTarea(page, 'Visitar la catedral');
  await page.locator('app-home .boton-principal').click();
  // El permiso ya estaba concedido: no se vuelve a preguntar.
  await expect(page.locator('ion-alert')).toHaveCount(0);

  const tarea = page.locator('app-home ion-item.tarea').first();
  await expect(tarea).toContainText('Visitar la catedral');
  await expect(tarea.locator('.ubicacion-tarea')).toContainText('Catedral 1001, Santiago');

  await tarea.locator('.boton-icono.editar').click();
  await expect(page.locator('app-detalle .datos-ubicacion')).toContainText('-33.437211');
  await expect(page.locator('app-detalle .datos-ubicacion')).toContainText('-70.650602');
});

test('si se niega la ubicación, la tarea se guarda igual y se avisa por qué', async ({ page, context }) => {
  await simularApis(page);
  await context.clearPermissions();
  await crearCuenta(page);

  await escribirTarea(page, 'Tarea sin GPS');
  await page.locator('app-home .boton-principal').click();
  await aceptarExplicacion(page);

  await expect(page.locator('app-home ion-item.tarea').first()).toContainText('Tarea sin GPS');
  await expect(page.locator('app-home .ubicacion-tarea')).toHaveCount(0);
  await expect(page.getByText('Tarea guardada sin ubicación: No se concedió el permiso de ubicación')).toBeAttached();
});

test('toma una foto con la cámara y la adjunta a la tarea', async ({ page, context }) => {
  await simularApis(page);
  await context.grantPermissions(['camera']);
  await crearCuenta(page);
  await page.locator('app-home ion-toggle').last().click(); // sin GPS en esta prueba

  await page.locator('app-home app-selector-imagen').getByText('Tomar foto').click();
  await page.locator('pwa-camera-modal-instance .shutter').click();
  await page.locator('pwa-camera-modal-instance .accept-use').click();

  const vistaPrevia = page.locator('app-home app-selector-imagen .vista-previa img');
  await expect(vistaPrevia).toHaveAttribute('src', /^data:image\/jpeg;base64,/);

  await escribirTarea(page, 'Tarea con foto');
  await page.locator('app-home .boton-principal').click();
  await expect(page.locator('app-home ion-item.tarea').first().locator('app-avatar-tarea img')).toBeVisible();
});

test('sincroniza las tareas con el servidor e importa tareas desde la API', async ({ page }) => {
  const servidor = await simularApis(page);
  await crearCuenta(page);
  await page.locator('app-home ion-toggle').last().click();

  await escribirTarea(page, 'Respaldar en el servidor');
  await page.locator('app-home .boton-principal').click();
  await page.locator('app-home .boton-nube').click();
  await expect.poll(() => servidor.map(t => t.titulo)).toContain('Respaldar en el servidor');
  expect(servidor[0]).not.toHaveProperty('imagen');

  await page.goto('/sincronizacion');
  await page.getByText('Importar desde la API').click();
  await expect(page.locator('.resultado.ok')).toContainText('3 importada(s)');

  await page.goto('/home');
  await expect(page.locator('app-home ion-item.tarea')).toHaveCount(4);
  await expect(page.locator('app-home')).toContainText('Responsable: Leanne Graham');
});

test('las tareas quedan cifradas en el almacenamiento del dispositivo', async ({ page }) => {
  await simularApis(page);
  await crearCuenta(page);
  await page.locator('app-home ion-toggle').last().click();
  await escribirTarea(page, 'Clave del wifi de la casa');
  await page.locator('app-home .boton-principal').click();
  await expect(page.locator('app-home ion-item.tarea').first()).toContainText('Clave del wifi');

  // En el navegador, Capacitor Preferences usa localStorage con el prefijo "CapacitorStorage.".
  const guardado = await page.evaluate(() =>
    Object.keys(localStorage)
      .filter(k => k.startsWith('CapacitorStorage.tareas_'))
      .map(k => localStorage.getItem(k) ?? ''),
  );
  expect(guardado).toHaveLength(1);
  expect(guardado[0].startsWith('enc:v1:')).toBe(true);
  expect(guardado[0]).not.toContain('wifi');
});

test('un título con código malicioso se muestra como texto y no se ejecuta', async ({ page }) => {
  await simularApis(page);
  let ejecutado = false;
  page.on('dialog', async dialogo => {
    ejecutado = true;
    await dialogo.dismiss();
  });
  await crearCuenta(page);
  await page.locator('app-home ion-toggle').last().click();
  await escribirTarea(page, '<img src=x onerror=alert(1)>Comprar pan');
  await page.locator('app-home .boton-principal').click();
  await expect(page.locator('app-home ion-item.tarea').first()).toContainText('Comprar pan');
  await expect(page.locator('app-home ion-item.tarea img[src="x"]')).toHaveCount(0);
  expect(ejecutado).toBe(false);
});

test('la sesión se conserva al recargar y se cierra desde el menú', async ({ page }) => {
  await simularApis(page);
  const correo = await crearCuenta(page);
  await page.reload();
  await expect(page).toHaveURL(/\/home/);

  await page.locator('ion-menu-button').first().click();
  await expect(page.locator('ion-menu .menu-usuario')).toContainText(correo);
  await expect(page.locator('[data-prueba="aviso-verificacion"]')).toBeVisible();
  await page.locator('ion-menu .menu-item.salir').click();
  await expect(page).toHaveURL(/\/login/);
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login/);

  // Vuelve a entrar con la cuenta creada en Firebase.
  await page.locator('ion-input[name="correo"] input').fill(correo);
  await page.locator('ion-input[name="contrasena"] input').fill(CONTRASENA);
  await page.locator('ion-button[type="submit"]').click();
  await expect(page).toHaveURL(/\/home/);
});

test('Firebase rechaza una contraseña incorrecta con un mensaje genérico', async ({ page }) => {
  const correo = await crearCuenta(page);
  await page.locator('ion-menu-button').first().click();
  await page.locator('ion-menu .menu-item.salir').click();
  await page.locator('ion-input[name="correo"] input').fill(correo);
  await page.locator('ion-input[name="contrasena"] input').fill('Equivocada99');
  await page.locator('ion-button[type="submit"]').click();
  await expect(page.locator('.error-login')).toContainText('Correo o contraseña incorrectos');
});

test('la página Diagnóstico muestra el dispositivo y captura los errores no controlados', async ({ page }) => {
  const erroresCsp: string[] = [];
  page.on('console', mensaje => {
    if (/Content Security Policy/i.test(mensaje.text())) erroresCsp.push(mensaje.text());
  });
  await simularApis(page);
  await crearCuenta(page);
  await page.goto('/diagnostico');
  await expect(page.locator('[data-prueba="tipo-dispositivo"]')).toHaveText('Navegador');
  await expect(page.locator('[data-prueba="arranque"]')).toContainText('ms');

  await page.locator('[data-prueba="provocar-error"]').click();
  await expect(page.locator('[data-prueba="registro"] li[data-nivel="error"]').first()).toContainText(
    'Error de prueba lanzado desde la página Diagnóstico',
  );
  // La política de seguridad (CSP) no bloqueó nada de la propia app.
  expect(erroresCsp).toEqual([]);
});
