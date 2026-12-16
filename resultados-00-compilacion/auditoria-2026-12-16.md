# Auditoría de seguridad

Fecha: 16-12-2026, 11:45:31 p. m.

Resultado: 16 controles, 1 alerta(s), 0 falla(s).

| Categoría OWASP MASVS | Control | Resultado | Detalle |
|---|---|---|---|
| MASVS-CODE | Dependencias de producción (npm audit) | OK | críticas: 0, altas: 0, moderadas: 0, bajas: 0 |
| MASVS-STORAGE | Secretos escritos en el código fuente | OK | 54 archivos revisados. La apiKey web de Firebase es pública por diseño. |
| MASVS-CODE | Código peligroso (innerHTML, eval, localStorage directo) | OK | No se encontró |
| MASVS-CRYPTO | Algoritmo de cifrado (AES-GCM 256 con IV aleatorio) | OK | Web Crypto API, clave no extraíble por persona |
| MASVS-STORAGE | Tareas guardadas cifradas en el dispositivo | OK | TareasService usa guardarSeguro |
| MASVS-STORAGE | El registro de depuración oculta datos sensibles | OK | Tokens, correos, contraseñas e imágenes se enmascaran antes de registrar |
| MASVS-PLATFORM | Política de seguridad de contenido (CSP) | OK | script-src 'self', object-src 'none' |
| MASVS-PLATFORM | La compilación no agrega scripts en línea (compatible con la CSP) | OK | inlineCritical desactivado |
| MASVS-NETWORK | APIs externas solo por HTTPS (producción) | OK | 2 direcciones externas, todas HTTPS |
| MASVS-AUTH | Producción usa Firebase real (no el emulador) | ALERTA | Aún no se pegó la configuración del proyecto Firebase en environment.prod.ts |
| MASVS-NETWORK | Capacitor sin contenido mixto ni tráfico sin cifrar | OK | androidScheme https, allowMixedContent false |
| MASVS-STORAGE | Copias de seguridad desactivadas (allowBackup) | OK | adb backup no puede extraer los datos |
| MASVS-PLATFORM | La app no se marca como depurable en el manifiesto | OK | La depuración solo se activa en compilaciones de depuración (Gradle) |
| MASVS-PLATFORM | Componentes exportados | OK | 1 actividad(es) exportada(s): solo la principal |
| MASVS-NETWORK | Configuración de seguridad de red de Android | OK | HTTPS obligatorio; excepciones solo de desarrollo: localhost, 127.0.0.1, 10.0.2.2 |
| MASVS-PLATFORM | Solo los permisos necesarios | OK | INTERNET, CAMERA, ACCESS_COARSE_LOCATION, ACCESS_FINE_LOCATION |
