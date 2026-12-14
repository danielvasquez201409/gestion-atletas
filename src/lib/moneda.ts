/**
 * Montos en pesos colombianos (COP). Se guardan como números enteros, sin decimales.
 */

const formatoCOP = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** 350000 -> "$ 350.000" */
export function formatearCOP(monto: number): string {
  return formatoCOP.format(monto);
}

/**
 * Convierte lo que se escribe en un campo de monto a un entero en pesos.
 * Acepta "350000", "350.000", "$ 350.000" o "350 000". Devuelve null si no es un monto válido.
 * No acepta centavos: en COP se trabaja con pesos enteros.
 */
export function leerMontoCOP(texto: string): number | null {
  const limpio = texto.replace(/[$\s.]/g, "").replace(/ /g, "");
  if (!/^\d+$/.test(limpio)) return null;
  const monto = Number(limpio);
  return Number.isSafeInteger(monto) ? monto : null;
}
