import { InjectionToken } from '@angular/core';
import { Camera, type CameraPlugin } from '@capacitor/camera';
import { Device, type DevicePlugin } from '@capacitor/device';
import { Geolocation, type GeolocationPlugin } from '@capacitor/geolocation';
import { Preferences, type PreferencesPlugin } from '@capacitor/preferences';

/**
 * Los plugins de Capacitor se entregan mediante InjectionTokens (patrón Adaptador).
 * Así los servicios no dependen directamente del plugin, y en las pruebas
 * automatizadas se pueden reemplazar por versiones simuladas.
 */
export const CAMARA = new InjectionToken<CameraPlugin>('Plugin de cámara', {
  providedIn: 'root',
  factory: () => Camera,
});

export const GEOLOCALIZACION = new InjectionToken<GeolocationPlugin>('Plugin de geolocalización', {
  providedIn: 'root',
  factory: () => Geolocation,
});

export const PREFERENCIAS = new InjectionToken<PreferencesPlugin>('Plugin de almacenamiento', {
  providedIn: 'root',
  factory: () => Preferences,
});

/** Información del dispositivo: sistema operativo, versión, modelo y si es un emulador. */
export const DISPOSITIVO = new InjectionToken<DevicePlugin>('Plugin de información del dispositivo', {
  providedIn: 'root',
  factory: () => Device,
});
