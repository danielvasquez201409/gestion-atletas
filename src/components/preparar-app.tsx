import { clienteConSesion } from "@/lib/datos/sesion";
import { crearCiclosQueFaltan } from "@/lib/datos/cobros";
import { crearFilasQueFaltan } from "@/lib/datos/semanas";
import { hoyEnColombia } from "@/lib/fechas";

/**
 * Al abrir la app (cada carga completa del diseño) crea lo que falte de la semana y los cobros:
 * filas del control semanal y ciclos de cobro hasta el mes en curso. No muestra nada;
 * va dentro de <Suspense> en el diseño. Repetirlo no duplica.
 */
export async function PrepararApp() {
  const supabase = await clienteConSesion();
  const hoy = hoyEnColombia();
  await Promise.allSettled([crearFilasQueFaltan(supabase, hoy), crearCiclosQueFaltan(supabase, hoy)]);
  return null;
}
