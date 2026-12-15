import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { RUTA_INGRESAR } from "@/lib/sesion";

/**
 * Cliente de Supabase con sesión verificada. Usar al inicio de cada lectura
 * y de cada Server Action: las acciones se pueden invocar con un POST directo,
 * así que no basta con proxy.ts. (Las reglas RLS son la última barrera.)
 */
export async function clienteConSesion() {
  // getClaims() lee la hora actual (vencimiento de la sesión). Con la precarga parcial,
  // las cookies pueden estar disponibles al prerenderizar: io() deja lo que sigue para la solicitud real.
  await io();
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect(RUTA_INGRESAR);
  return supabase;
}
