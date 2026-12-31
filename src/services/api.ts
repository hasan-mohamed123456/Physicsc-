/**
 * Shared API URL and native-package detection helpers.
 * Ensures packaged Android (Capacitor APK) and Windows (Tauri EXE) apps
 * degrade smoothly when no remote VITE_API_BASE_URL is configured.
 */

export function isPackagedNativeApp(): boolean {
  if (typeof window === 'undefined') return false;
  if ('__TAURI_INTERNALS__' in window || '__TAURI__' in window) {
    return true;
  }
  const loc = window.location;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
    return true;
  }
  return (
    loc.protocol === 'capacitor:' ||
    loc.protocol === 'tauri:' ||
    loc.protocol === 'file:' ||
    loc.hostname === 'tauri.localhost' ||
    loc.hostname.endsWith('.localhost') ||
    (loc.hostname === 'localhost' && !loc.port)
  );
}

export function getCustomApiBaseUrl(): string {
  return ((import.meta.env.VITE_API_BASE_URL as string | undefined) || '').trim().replace(/\/+$/, '');
}

export function resolveApiUrl(path: string): string {
  const customBase = getCustomApiBaseUrl();
  if (customBase) {
    return `${customBase}${path.startsWith('/') ? path : `/${path}`}`;
  }
  return path;
}

export function canCallBackendApi(): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  if (isPackagedNativeApp() && !getCustomApiBaseUrl()) {
    return false;
  }
  return true;
}
