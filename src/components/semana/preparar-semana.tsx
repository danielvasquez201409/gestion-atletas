import { clienteConSesion } from "@/lib/datos/sesion";
import { crearFilasQueFaltan } from "@/lib/datos/semanas";
import { hoyEnColombia } from "@/lib/fechas";

/**
 * Al abrir la app (cada carga completa del diseño) crea las filas de la semana
 * en curso que falten. No muestra nada; va dentro de <Suspense> en el diseño.
 */
export async function PrepararSemana() {
  const supabase = await clienteConSesion();
  try {
    await crearFilasQueFaltan(supabase, hoyEnColombia());
  } catch {
    // Si falla (sin conexión), la pantalla Semana lo intenta de nuevo al abrirse.
  }
  return null;
}
