"use server";

import { refresh } from "next/cache";
import { clienteConSesion } from "@/lib/datos/sesion";
import { huellaToken, nuevoToken } from "@/lib/invitaciones";
import { scriptPlanilla } from "@/lib/planilla";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";

export type EstadoScript = { script?: string; error?: string };

/** Crea una clave nueva para la planilla (la anterior deja de servir) y devuelve el script con ella. */
export async function generarScriptPlanilla(): Promise<EstadoScript> {
  const supabase = await clienteConSesion();
  const clave = nuevoToken();
  const { error } = await supabase.rpc("guardar_clave_planilla", { p_hash: huellaToken(clave) });
  if (error) return { error: "No se pudo generar la clave. Inténtalo de nuevo." };
  refresh();
  return { script: scriptPlanilla({ url: SUPABASE_URL, claveSupabase: SUPABASE_PUBLISHABLE_KEY, clave }) };
}
