# Mis Tareas 3.0 · Instrucciones de la Unidad 3

Todo se ejecuta en la terminal de Visual Studio Code, dentro de la carpeta `todo-list`.

## 0. Emuladores en la nube (sin instalar Android Studio)

El archivo `.github/workflows/emuladores.yml` compila la app y la prueba con Jest + Appium en
emuladores de Android 11, 14 (teléfono y tablet) y 15 en GitHub Actions, cada vez que subes cambios a GitHub.
Los resultados (matriz, capturas, Logcat y auditoría) quedan en la rama **resultados** del repositorio.

## 1. Instalar lo nuevo en tu computador (una sola vez)

1. Copia el contenido del zip dentro de `todo-list` y acepta reemplazar.
2. Ejecuta:

```
node scripts/configurar-u3.mjs
```

## 2. Crear el proyecto Android (una sola vez)

```
npx ng build
npx cap add android
npm run android:configurar
```

## 3. Crear los emuladores en Android Studio

Abre Android Studio, ve a **More Actions → Virtual Device Manager → Create Virtual Device** y crea:

| Emulador | Imagen del sistema | Para qué |
|---|---|---|
| Pixel 8 | Android 15 (API 35), Google Play | Versión reciente |
| Pixel 5 | Android 11 (API 30), Google Play | Versión antigua |
| Medium Tablet | Android 14 (API 34), Google Play | Pantalla grande |

Elige imágenes con **Google Play**: permiten actualizar *Android System WebView* desde la Play Store
del emulador. En Android 11 el WebView de fábrica es antiguo y la app avisará que hay que actualizarlo.

## 4. Ejecutar la app en el emulador

Terminal 1 (déjala abierta):

```
npm run servidores
```

Terminal 2:

```
npm run emulador -- puertos
npm run android
```

En Android Studio, elige el emulador arriba y presiona el botón verde **Run**.

## 5. Depurar

- **Chrome DevTools:** abre `chrome://inspect` en Chrome del computador y presiona **inspect** bajo *Mis Tareas*. Tienes consola, red, rendimiento y puntos de interrupción.
- **Logcat:** en Android Studio, pestaña **Logcat**, filtra por `MisTareas`. También: `npm run emulador -- registro`.
- **Página Diagnóstico:** menú de la app → Diagnóstico.

Escenarios con el emulador:

```
npm run emulador -- gps valparaiso      Cambia el GPS
npm run emulador -- red lenta           Red 2G lenta
npm run emulador -- red sin             Sin conexión
npm run emulador -- red normal          Vuelve la conexión
npm run emulador -- permisos revocar    Quita los permisos
npm run emulador -- bateria 10          Batería baja
npm run emulador -- almacenamiento      Muestra los datos cifrados
```

## 6. Pruebas automatizadas

```
npm run test:unit          Pruebas unitarias (Vitest)
npm run test:seguridad     Pruebas de seguridad
npm run test:e2e           Pruebas en navegador (Playwright)
npm run auditoria          Auditoría de seguridad
npm run android:apk        Compila el APK para Appium
npm run test:emuladores    Jest + Appium en TODOS los emuladores abiertos
```

El resultado por emulador queda en `reportes/matriz-emuladores.md`.

## 7. Firebase real (opcional)

Por defecto la app usa el emulador local de Firebase (`npm run servidores`).
Para usar tu proyecto real: en la consola de Firebase, activa **Authentication → Email/Password**,
registra una app web, copia su configuración en `src/environments/environment.ts` y
`src/environments/environment.prod.ts`, y en `environment.ts` cambia `firebaseEmulador` a `null`.

## 8. Entrega

Antes de comprimir, borra `node_modules`, `www` y `android/app/build` (se regeneran con `npm install`).
Luego, clic derecho en `todo-list` → **WinRAR → Añadir al archivo** → formato **RAR**.
