import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "./tipos-bd";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./config";

/**
 * Cliente de Supabase para componentes de servidor y Server Actions.
 * Crear uno nuevo en cada solicitud. Lee cookies, así que quien lo use
 * debe estar dentro de <Suspense> (Cache Components).
 */
export async function crearClienteServidor() {
  const almacen = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return almacen.getAll();
      },
      setAll(cookiesAGuardar) {
        try {
          cookiesAGuardar.forEach(({ name, value, options }) => almacen.set(name, value, options));
        } catch {
          // Desde un componente de servidor no se pueden escribir cookies.
          // No pasa nada: proxy.ts ya renueva la sesión en cada solicitud.
        }
      },
    },
  });
}
