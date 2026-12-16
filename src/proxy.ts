import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { COOKIE_ACTIVIDAD, RUTA_INGRESAR, esRutaPublica, sesionVencidaPorInactividad } from "@/lib/sesion";

/**
 * Se ejecuta antes de cada página:
 *  1. Renueva la sesión de Supabase (cookies).
 *  2. Sin sesión → /ingresar.
 *  3. Más de 30 min sin actividad → cierra la sesión y vuelve a /ingresar.
 *  4. Con sesión no se vuelve a /ingresar.
 * Es la primera barrera; la segunda son las reglas RLS de la base de datos.
 * Excepción: /registro/<token>, el formulario público que llena el atleta.
 */
export async function proxy(request: NextRequest) {
  // Páginas públicas (registro del atleta con su enlace): sin sesión ni control de inactividad.
  if (esRutaPublica(request.nextUrl.pathname)) return NextResponse.next({ request });

  let respuesta = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesAGuardar, encabezados) {
        cookiesAGuardar.forEach(({ name, value }) => request.cookies.set(name, value));
        respuesta = NextResponse.next({ request });
        cookiesAGuardar.forEach(({ name, value, options }) => respuesta.cookies.set(name, value, options));
        Object.entries(encabezados ?? {}).forEach(([clave, valor]) => respuesta.headers.set(clave, valor));
      },
    },
  });

  /** Redirige conservando las cookies de sesión que Supabase haya renovado. */
  const redirigir = (ruta: string, motivo?: string) => {
    const url = request.nextUrl.clone();
    url.pathname = ruta;
    url.search = motivo ? `?motivo=${motivo}` : "";
    const redireccion = NextResponse.redirect(url);
    respuesta.cookies.getAll().forEach((c) => redireccion.cookies.set(c));
    respuesta.headers.forEach((valor, clave) => {
      if (clave.toLowerCase() !== "set-cookie" && clave.toLowerCase() !== "location") {
        redireccion.headers.set(clave, valor);
      }
    });
    return redireccion;
  };

  const ruta = request.nextUrl.pathname;
  // getClaims valida el token; no confiar en getSession() en el servidor.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims) {
    return ruta === RUTA_INGRESAR ? respuesta : redirigir(RUTA_INGRESAR);
  }

  const ultimaActividad = Number(request.cookies.get(COOKIE_ACTIVIDAD)?.value ?? NaN);
  if (sesionVencidaPorInactividad(Number.isFinite(ultimaActividad) ? ultimaActividad : null, Date.now())) {
    await supabase.auth.signOut({ scope: "local" });
    const salida = redirigir(RUTA_INGRESAR, "inactividad");
    salida.cookies.delete(COOKIE_ACTIVIDAD);
    return salida;
  }

  return ruta === RUTA_INGRESAR ? redirigir("/") : respuesta;
}

export const config = {
  // Todo menos archivos estáticos e imágenes.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
