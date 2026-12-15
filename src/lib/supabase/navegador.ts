import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./tipos-bd";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

/** Cliente de Supabase para componentes del navegador ("use client"). */
export function crearClienteNavegador() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
