/**
 * Tiempos de carrera (resultado oficial y segmentos).
 * Se escriben como h:mm:ss (5:12:33) o mm:ss (45:10, 1:25) y se guardan en
 * Postgres como INTERVAL. Internamente se trabaja en segundos enteros.
 */

/** "5:12:33" -> 18753; "45:10" -> 2710. null si el formato no es válido. */
export function leerTiempo(texto: string): number | null {
  const limpio = texto.trim();
  const tres = /^(\d{1,3}):([0-5]\d):([0-5]\d)$/.exec(limpio);
  if (tres) return Number(tres[1]) * 3600 + Number(tres[2]) * 60 + Number(tres[3]);
  const dos = /^([0-5]?\d):([0-5]\d)$/.exec(limpio);
  if (dos) return Number(dos[1]) * 60 + Number(dos[2]);
  return null;
}

/** 18753 -> "5:12:33"; 2710 -> "45:10"; 85 -> "1:25". */
export function formatearTiempo(segundos: number): string {
  const total = Math.round(segundos);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Segundos -> texto que Postgres acepta como INTERVAL ("5:12:33"). */
export function aIntervalo(segundos: number): string {
  const h = Math.floor(segundos / 3600);
  const m = Math.floor((segundos % 3600) / 60);
  const s = segundos % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * INTERVAL tal como lo devuelve Postgres ("05:12:33", "1 day 02:00:00",
 * "00:45:10.5") -> segundos. null si no se reconoce.
 */
export function desdeIntervalo(valor: string | null | undefined): number | null {
  if (!valor) return null;
  const m = /^(?:(\d+) days? )?(\d+):(\d{2}):(\d{2}(?:\.\d+)?)$/.exec(valor.trim());
  if (!m) return null;
  return Math.round(Number(m[1] ?? 0) * 86400 + Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4]));
}
