import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./tipos-bd";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

/**
 * Cliente sin sesión (rol anon) para las páginas públicas, como el registro del atleta.
 * No lee cookies: aunque el entrenador tenga la sesión abierta, actúa como visitante.
 * Con este rol solo se pueden llamar las funciones públicas de la base; las tablas
 * están cerradas por las reglas de acceso.
 */
export function crearClientePublico() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
