/** Reglas de sesión compartidas entre proxy.ts y el navegador. */

/** Minutos sin actividad antes de cerrar la sesión. */
export const MINUTOS_INACTIVIDAD = 30;
export const MS_INACTIVIDAD = MINUTOS_INACTIVIDAD * 60 * 1000;

/** Cookie con la marca de tiempo (ms) de la última actividad en la app. */
export const COOKIE_ACTIVIDAD = "ultima_actividad";

/** Pantalla de ingreso (sin menú). */
export const RUTA_INGRESAR = "/ingresar";

/** Rutas públicas: el registro del atleta con su enlace personal (/registro/<token>). */
export function esRutaPublica(ruta: string): boolean {
  return /^\/registro\/[^/]+\/?$/.test(ruta);
}

/** ¿Se superó el tiempo de inactividad? Sin marca registrada se considera activa. */
export function sesionVencidaPorInactividad(ultimaActividad: number | null, ahora: number): boolean {
  if (ultimaActividad === null || !Number.isFinite(ultimaActividad)) return false;
  return ahora - ultimaActividad > MS_INACTIVIDAD;
}

/** Guarda en el navegador la marca de actividad actual (la lee proxy.ts). */
export function registrarActividadEnNavegador(ahora: number = Date.now()) {
  // Dura más que el límite para que el servidor pueda detectar la inactividad.
  document.cookie = `${COOKIE_ACTIVIDAD}=${ahora}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
}

/** Lee la marca de actividad del navegador. */
export function leerActividadEnNavegador(): number | null {
  const par = document.cookie.split("; ").find((c) => c.startsWith(`${COOKIE_ACTIVIDAD}=`));
  if (!par) return null;
  const valor = Number(par.split("=")[1]);
  return Number.isFinite(valor) ? valor : null;
}
