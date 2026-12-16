# Resultados de las pruebas en emuladores Android

Ejecutadas con Jest + Appium (UiAutomator2) en GitHub Actions. Fecha: 2026-12-16T23:52:36.549Z

| Emulador | WebView | Pantalla | Aprobadas | Fallidas | Total |
|---|---|---|---|---|---|
| Android 11 (API 30) · pixel_4 | 83.0.4103.106 | 1080x2280 | 1 | 0 | 1 |
| Android 14 (API 34) · medium_tablet | 113.0.5672.136 | 2560x1600 | 12 | 9 | 21 |
| Android 15 (API 35) · pixel_7_pro | 124.0.6367.219 | 1440x3120 | 19 | 2 | 21 |

## Compilación

```
> Task :capacitor-camera:checkKotlinGradlePluginConfigurationErrors SKIPPED
> Task :capacitor-geolocation:checkKotlinGradlePluginConfigurationErrors SKIPPED
```

Últimas líneas:

```
> Task :capacitor-preferences:prepareDebugArtProfile
> Task :capacitor-preferences:prepareLintJarForPublish
> Task :capacitor-preferences:mergeDebugJavaResource
> Task :capacitor-status-bar:checkDebugAarMetadata
> Task :capacitor-preferences:syncDebugLibJars
> Task :capacitor-preferences:bundleDebugAar
> Task :capacitor-preferences:assembleDebug
> Task :capacitor-status-bar:stripDebugDebugSymbols NO-SOURCE
> Task :capacitor-status-bar:copyDebugJniLibsProjectAndLocalJars
> Task :capacitor-status-bar:extractDebugAnnotations
> Task :capacitor-status-bar:extractDeepLinksForAarDebug
> Task :capacitor-status-bar:mergeDebugGeneratedProguardFiles
> Task :capacitor-status-bar:mergeDebugConsumerProguardFiles
> Task :capacitor-status-bar:prepareDebugArtProfile
> Task :capacitor-status-bar:prepareLintJarForPublish
> Task :capacitor-status-bar:mergeDebugJavaResource
> Task :capacitor-status-bar:syncDebugLibJars
> Task :capacitor-status-bar:bundleDebugAar
> Task :capacitor-status-bar:assembleDebug

[Incubating] Problems report is available at: file:///home/runner/work/mis-tareas-ionic/mis-tareas-ionic/android/build/reports/problems/problems-report.html

BUILD SUCCESSFUL in 1m 42s
339 actionable tasks: 339 executed

```

Auditoría: [auditoria-2026-12-16.md](resultados-00-compilacion/auditoria-2026-12-16.md)

## Android 11 (API 30) · pixel_4


### 00-compatibilidad.test.cjs

- OK · la app abre normalmente o avisa que hay que actualizar el WebView (4341 ms)

Capturas: [android11-pixel_4-00-compatibilidad.png](resultados-api30-pixel_4-00-compatibilidad/capturas/android11-pixel_4-00-compatibilidad.png)

## Android 14 (API 34) · medium_tablet


### 00-compatibilidad.test.cjs

- OK · la app abre normalmente o avisa que hay que actualizar el WebView (4896 ms)

Capturas: [android14-medium_tablet-00-compatibilidad.png](resultados-api34-medium_tablet-00-compatibilidad/capturas/android14-medium_tablet-00-compatibilidad.png)

### 01-arranque.test.cjs

- OK · sin sesión, abre la pantalla de inicio de sesión (1894 ms)
- OK · el arranque en frío tarda menos de 5 segundos (3643 ms)
- OK · la página Diagnóstico reconoce el emulador y su versión de Android (35941 ms)
- OK · la app mide su arranque y no tuvo bloqueos graves de la pantalla (109 ms)

Capturas: [android14-medium_tablet-01-inicio-sesion.png](resultados-api34-medium_tablet-01-arranque/capturas/android14-medium_tablet-01-inicio-sesion.png), [android14-medium_tablet-02-diagnostico.png](resultados-api34-medium_tablet-01-arranque/capturas/android14-medium_tablet-02-diagnostico.png), [android14-medium_tablet-fin-arranque.png](resultados-api34-medium_tablet-01-arranque/capturas/android14-medium_tablet-fin-arranque.png)

### 02-autenticacion.test.cjs

- OK · no permite crear una cuenta con una contraseña débil (17145 ms)
- FALLA · crea una cuenta en Firebase y entra a la lista de tareas (1518 ms)
```
unknown error: WebDriverError: Could not proxy command to the remote server. Original error: connect ECONNREFUSED 127.0.0.1:42155 when running "element" with method "POST" and args "{"using":"css selector","value":"ion-segment-button[value=\"ingresar\"]"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Browser.$ (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:4000:71)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:83:20)
    at tocar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:92:20)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/02-autenticacion.test.cjs:28:5)
```
- FALLA · la sesión se conserva al cerrar y volver a abrir la app (1537 ms)
```
unknown error: WebDriverError: Error executing adbExec. Original error: 'Command '/usr/local/lib/android/sdk/platform-tools/adb -P 5037 -s emulator-5554 shell dumpsys activity processes' exited with code 1'; Command output: adb: device 'emulator-5554' not found
 when running "appium/device/terminate_app" with method "POST" and args "{"appId":"cl.ipss.mistareas"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/02-autenticacion.test.cjs:34:5)
```
- FALLA · rechaza una contraseña incorrecta con un mensaje genérico (1522 ms)
```
unknown error: WebDriverError: Could not proxy command to the remote server. Original error: connect ECONNREFUSED 127.0.0.1:42155 when running "element" with method "POST" and args "{"using":"css selector","value":"ion-menu-button"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Browser.$ (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:4000:71)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:83:20)
    at tocar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:92:20)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/02-autenticacion.test.cjs:41:5)
```
- FALLA · vuelve a entrar con la contraseña correcta (1521 ms)
```
unknown error: WebDriverError: Could not proxy command to the remote server. Original error: connect ECONNREFUSED 127.0.0.1:42155 when running "element" with method "POST" and args "{"using":"css selector","value":"ion-input[name=\"contrasena\"] input"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Browser.$ (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:4000:71)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:83:20)
    at escribir (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:97:20)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/02-autenticacion.test.cjs:53:5)
```

Capturas: [android14-medium_tablet-03-contrasena-debil.png](resultados-api34-medium_tablet-02-autenticacion/capturas/android14-medium_tablet-03-contrasena-debil.png)

### 03-gps-permisos.test.cjs

- FALLA · explica el permiso, muestra el diálogo de Android y registra la ubicación del emulador (1 ms)
```
Error: waitUntil condition failed with the following reason: WebDriverError: no such window: target window already closed
from unknown error: web view not found
  (Session info: chrome=113.0.5672.136) when running "elements" with method "POST" and args "{"using":"css selector","value":"ion-button[data-prueba=\"enviar-login\"]"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    ---
from unknown error: web view not found
  (Session info: chrome=113.0.5672.136) when running "elements" with method "POST" and args "{"using":"css selector","value":"ion-button[data-prueba=\"enviar-login\"]"}"
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:84:3)
    at tocar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:92:20)
    at crearCuenta (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:130:3)
```
- FALLA · usa la nueva ubicación cuando el GPS del emulador cambia de ciudad (1 ms)
```
Error: waitUntil condition failed with the following reason: WebDriverError: no such window: target window already closed
from unknown error: web view not found
  (Session info: chrome=113.0.5672.136) when running "elements" with method "POST" and args "{"using":"css selector","value":"ion-button[data-prueba=\"enviar-login\"]"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    ---
from unknown error: web view not found
  (Session info: chrome=113.0.5672.136) when running "elements" with method "POST" and args "{"using":"css selector","value":"ion-button[data-prueba=\"enviar-login\"]"}"
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:84:3)
    at tocar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:92:20)
    at crearCuenta (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:130:3)
```
- FALLA · si se revoca el permiso, la tarea se guarda igual y avisa cómo activarlo (0 ms)
```
Error: waitUntil condition failed with the following reason: WebDriverError: no such window: target window already closed
from unknown error: web view not found
  (Session info: chrome=113.0.5672.136) when running "elements" with method "POST" and args "{"using":"css selector","value":"ion-button[data-prueba=\"enviar-login\"]"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    ---
from unknown error: web view not found
  (Session info: chrome=113.0.5672.136) when running "elements" with method "POST" and args "{"using":"css selector","value":"ion-button[data-prueba=\"enviar-login\"]"}"
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:84:3)
    at tocar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:92:20)
    at crearCuenta (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:130:3)
```

Capturas: [android14-medium_tablet-fin-gps.png](resultados-api34-medium_tablet-03-gps-permisos/capturas/android14-medium_tablet-fin-gps.png)

### 04-camara.test.cjs

- OK · pide el permiso de cámara y abre la cámara del sistema (10969 ms)
- OK · toma la foto con la cámara del emulador; si no se puede, al cancelar la app vuelve sin errores (13741 ms)

Capturas: [android14-medium_tablet-09-permiso-camara.png](resultados-api34-medium_tablet-04-camara/capturas/android14-medium_tablet-09-permiso-camara.png), [android14-medium_tablet-09b-camara-abierta.png](resultados-api34-medium_tablet-04-camara/capturas/android14-medium_tablet-09b-camara-abierta.png), [android14-medium_tablet-10-foto-adjunta.png](resultados-api34-medium_tablet-04-camara/capturas/android14-medium_tablet-10-foto-adjunta.png), [android14-medium_tablet-fin-camara.png](resultados-api34-medium_tablet-04-camara/capturas/android14-medium_tablet-fin-camara.png)

### 05-sin-conexion.test.cjs

- FALLA · sin internet, la tarea se guarda en el dispositivo y queda pendiente (26411 ms)
```
Error: element ("app-home ion-item.tarea") still not existing after 20000ms
    at /home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:9328:27
    at invokeElementCommand (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:16759:20)
    at Element.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Element.waitForExist (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:15057:23)
    at invokeElementCommand (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:16759:20)
    at Element.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:84:3)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/05-sin-conexion.test.cjs:33:5)
```
- OK · al recuperar la conexión, la tarea se sincroniza sola con el servidor (130 ms)

Capturas: [android14-medium_tablet-fin-sin-conexion.png](resultados-api34-medium_tablet-05-sin-conexion/capturas/android14-medium_tablet-fin-sin-conexion.png)

### 06-seguridad.test.cjs

- OK · las tareas se guardan cifradas en SharedPreferences (no se leen con acceso al dispositivo) (7010 ms)
- OK · las copias de seguridad están desactivadas (allowBackup=false) (152 ms)
- FALLA · un título con código HTML se muestra como texto y no se ejecuta (20827 ms)
```
Error: element ("app-home ion-input[name="titulo"] input") still not existing after 20000ms
    at /home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:9328:27
    at invokeElementCommand (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:16759:20)
    at Element.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Element.waitForExist (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:15057:23)
    at invokeElementCommand (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:16759:20)
    at Element.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:84:3)
    at escribir (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:97:20)
    at escribirTarea (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:210:3)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/06-seguridad.test.cjs:36:5)
```
- OK · al cerrar la sesión, las páginas privadas ya no se pueden abrir (5951 ms)

Capturas: [android14-medium_tablet-fin-seguridad.png](resultados-api34-medium_tablet-06-seguridad/capturas/android14-medium_tablet-fin-seguridad.png)

## Android 15 (API 35) · pixel_7_pro


### 00-compatibilidad.test.cjs

- OK · la app abre normalmente o avisa que hay que actualizar el WebView (4987 ms)

Capturas: [android15-pixel_7_pro-00-compatibilidad.png](resultados-api35-pixel_7_pro-00-compatibilidad/capturas/android15-pixel_7_pro-00-compatibilidad.png)

### 01-arranque.test.cjs

- OK · sin sesión, abre la pantalla de inicio de sesión (1223 ms)
- OK · el arranque en frío tarda menos de 5 segundos (4532 ms)
- OK · la página Diagnóstico reconoce el emulador y su versión de Android (31250 ms)
- OK · la app mide su arranque y no tuvo bloqueos graves de la pantalla (50 ms)

Capturas: [android15-pixel_7_pro-01-inicio-sesion.png](resultados-api35-pixel_7_pro-01-arranque/capturas/android15-pixel_7_pro-01-inicio-sesion.png), [android15-pixel_7_pro-02-diagnostico.png](resultados-api35-pixel_7_pro-01-arranque/capturas/android15-pixel_7_pro-02-diagnostico.png), [android15-pixel_7_pro-fin-arranque.png](resultados-api35-pixel_7_pro-01-arranque/capturas/android15-pixel_7_pro-fin-arranque.png)

### 02-autenticacion.test.cjs

- OK · no permite crear una cuenta con una contraseña débil (17246 ms)
- OK · crea una cuenta en Firebase y entra a la lista de tareas (22427 ms)
- OK · la sesión se conserva al cerrar y volver a abrir la app (12879 ms)
- OK · rechaza una contraseña incorrecta con un mensaje genérico (13170 ms)
- OK · vuelve a entrar con la contraseña correcta (4918 ms)

Capturas: [android15-pixel_7_pro-03-contrasena-debil.png](resultados-api35-pixel_7_pro-02-autenticacion/capturas/android15-pixel_7_pro-03-contrasena-debil.png), [android15-pixel_7_pro-04-credenciales-incorrectas.png](resultados-api35-pixel_7_pro-02-autenticacion/capturas/android15-pixel_7_pro-04-credenciales-incorrectas.png), [android15-pixel_7_pro-fin-autenticacion.png](resultados-api35-pixel_7_pro-02-autenticacion/capturas/android15-pixel_7_pro-fin-autenticacion.png)

### 03-gps-permisos.test.cjs

- OK · explica el permiso, muestra el diálogo de Android y registra la ubicación del emulador (19723 ms)
- OK · usa la nueva ubicación cuando el GPS del emulador cambia de ciudad (8942 ms)
- OK · si se revoca el permiso, la tarea se guarda igual y avisa cómo activarlo (19750 ms)

Capturas: [android15-pixel_7_pro-05-explicacion-ubicacion.png](resultados-api35-pixel_7_pro-03-gps-permisos/capturas/android15-pixel_7_pro-05-explicacion-ubicacion.png), [android15-pixel_7_pro-06-permiso-android.png](resultados-api35-pixel_7_pro-03-gps-permisos/capturas/android15-pixel_7_pro-06-permiso-android.png), [android15-pixel_7_pro-07-tarea-con-ubicacion.png](resultados-api35-pixel_7_pro-03-gps-permisos/capturas/android15-pixel_7_pro-07-tarea-con-ubicacion.png), [android15-pixel_7_pro-08-permiso-revocado.png](resultados-api35-pixel_7_pro-03-gps-permisos/capturas/android15-pixel_7_pro-08-permiso-revocado.png), [android15-pixel_7_pro-fin-gps.png](resultados-api35-pixel_7_pro-03-gps-permisos/capturas/android15-pixel_7_pro-fin-gps.png)

### 04-camara.test.cjs

- OK · pide el permiso de cámara y abre la cámara del sistema (13360 ms)
- OK · toma la foto con la cámara del emulador; si no se puede, al cancelar la app vuelve sin errores (10518 ms)

Capturas: [android15-pixel_7_pro-09-permiso-camara.png](resultados-api35-pixel_7_pro-04-camara/capturas/android15-pixel_7_pro-09-permiso-camara.png), [android15-pixel_7_pro-09b-camara-abierta.png](resultados-api35-pixel_7_pro-04-camara/capturas/android15-pixel_7_pro-09b-camara-abierta.png), [android15-pixel_7_pro-10-foto-adjunta.png](resultados-api35-pixel_7_pro-04-camara/capturas/android15-pixel_7_pro-10-foto-adjunta.png), [android15-pixel_7_pro-fin-camara.png](resultados-api35-pixel_7_pro-04-camara/capturas/android15-pixel_7_pro-fin-camara.png)

### 05-sin-conexion.test.cjs

- OK · sin internet, la tarea se guarda en el dispositivo y queda pendiente (9074 ms)
- OK · al recuperar la conexión, la tarea se sincroniza sola con el servidor (993 ms)

Capturas: [android15-pixel_7_pro-11-sin-conexion.png](resultados-api35-pixel_7_pro-05-sin-conexion/capturas/android15-pixel_7_pro-11-sin-conexion.png), [android15-pixel_7_pro-fin-sin-conexion.png](resultados-api35-pixel_7_pro-05-sin-conexion/capturas/android15-pixel_7_pro-fin-sin-conexion.png)

### 06-seguridad.test.cjs

- OK · las tareas se guardan cifradas en SharedPreferences (no se leen con acceso al dispositivo) (11089 ms)
- OK · las copias de seguridad están desactivadas (allowBackup=false) (172 ms)
- FALLA · un título con código HTML se muestra como texto y no se ejecuta (1522 ms)
```
unknown error: WebDriverError: Could not proxy command to the remote server. Original error: connect ECONNREFUSED 127.0.0.1:44753 when running "element" with method "POST" and args "{"using":"css selector","value":"app-home ion-input[name=\"titulo\"] input"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Browser.$ (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:4000:71)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:83:20)
    at escribir (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:97:20)
    at escribirTarea (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:210:3)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/06-seguridad.test.cjs:36:5)
```
- FALLA · al cerrar la sesión, las páginas privadas ya no se pueden abrir (16617 ms)
```
unknown error: WebDriverError: Could not proxy command to the remote server. Original error: connect ECONNREFUSED 127.0.0.1:44753 when running "element" with method "POST" and args "{"using":"css selector","value":"ion-menu-button"}"
    at FetchRequest._request (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2710:19)
    at processTicksAndRejections (node:internal/process/task_queues:103:5)
    at FetchRequest.makeRequest (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriver/build/node.js:2742:14)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at Browser.$ (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/webdriverio/build/node.js:4000:71)
    at Browser.wrapCommandFn (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/node_modules/@wdio/utils/build/index.js:1428:23)
    at esperar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:83:20)
    at tocar (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/ayudantes.cjs:92:20)
    at Object.<anonymous> (/home/runner/work/mis-tareas-ionic/mis-tareas-ionic/appium/pruebas/06-seguridad.test.cjs:47:5)
```
