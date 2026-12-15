import "server-only";
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/servidor";
import { RUTA_INGRESAR } from "@/lib/sesion";

/**
 * Cliente de Supabase con sesión verificada. Usar al inicio de cada lectura
 * y de cada Server Action: las acciones se pueden invocar con un POST directo,
 * así que no basta con proxy.ts. (Las reglas RLS son la última barrera.)
 */
export async function clienteConSesion() {
  const supabase = await crearClienteServidor();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect(RUTA_INGRESAR);
  return supabase;
}
