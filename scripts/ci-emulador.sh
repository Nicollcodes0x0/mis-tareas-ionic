#!/usr/bin/env bash
# Se ejecuta dentro de GitHub Actions con el emulador ya encendido.
# Uso: bash scripts/ci-emulador.sh "<filtro de pruebas>"   (vacío = todas las pruebas)
FILTRO="$1"
mkdir -p reportes/capturas

# Emulador más estable en la nube: sin avisos de "no responde" y sin el launcher, que consume recursos.
adb shell settings put global hide_error_dialogs 1 || true
adb shell pm disable-user --user 0 com.google.android.apps.nexuslauncher || true
adb shell input keyevent 82 || true
sleep 15

# El emulador llega al json-server y al emulador de Firebase del computador por "localhost".
adb reverse tcp:3000 tcp:3000
adb reverse tcp:9099 tcp:9099

# Información del emulador (versión de Android y del WebView).
WEBVIEW=$(adb shell dumpsys package com.google.android.webview | grep -m1 versionName | sed 's/.*versionName=//' | tr -d '\r')
if [ -z "$WEBVIEW" ]; then
  WEBVIEW=$(adb shell dumpsys package com.android.webview | grep -m1 versionName | sed 's/.*versionName=//' | tr -d '\r')
fi
cat > reportes/dispositivo.json <<JSON
{
  "android": "$(adb shell getprop ro.build.version.release | tr -d '\r')",
  "api": "$(adb shell getprop ro.build.version.sdk | tr -d '\r')",
  "modelo": "$(adb shell getprop ro.product.model | tr -d '\r')",
  "perfil": "${NOMBRE_DISPOSITIVO}",
  "webview": "${WEBVIEW}",
  "pantalla": "$(adb shell wm size | sed 's/.*: //' | tr -d '\r')"
}
JSON
cat reportes/dispositivo.json

# Registro completo de Logcat mientras corren las pruebas.
adb logcat -c
adb logcat -v time > reportes/logcat-completo.txt &
LOGCAT=$!

DISPOSITIVO=emulator-5554 NODE_NO_WARNINGS=1 node --experimental-vm-modules node_modules/jest/bin/jest.js \
  --config appium/jest.config.cjs --json --outputFile=reportes/appium.json $FILTRO
RESULTADO=$?

kill $LOGCAT 2>/dev/null
grep -E "MisTareas|Capacitor/Console|AndroidRuntime|FATAL|chromium" reportes/logcat-completo.txt > reportes/logcat-app.txt || true
adb shell run-as cl.ipss.mistareas cat shared_prefs/CapacitorStorage.xml > reportes/almacenamiento.xml 2>/dev/null || true
cp reportes/appium.log reportes/appium-servidor.log 2>/dev/null || true
exit $RESULTADO
