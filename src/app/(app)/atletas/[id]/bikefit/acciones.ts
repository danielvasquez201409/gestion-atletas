"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { hoyEnColombia } from "@/lib/fechas";
import { textoResumen } from "@/lib/bikefit";
import { esquemaRangos, rutaFotoValida, validarAnalisis } from "@/lib/validacion/bikefit";

export type DatosAnalisis = { id: string; fecha: string; notas: string; analisis: unknown; fotos: string[] };

/**
 * Guarda un análisis de video como test de bikefit. Las fotos ya se subieron desde el navegador
 * al espacio "analisis"; aquí solo se revisan sus rutas. Si algo falla, se borran.
 */
export async function guardarAnalisisBici(atletaId: string, datos: DatosAnalisis): Promise<{ error: string }> {
  const supabase = await clienteConSesion();
  const fotos = Array.isArray(datos.fotos) ? datos.fotos.slice(0, 3) : [];
  const fallar = async (error: string) => {
    if (fotos.length) await supabase.storage.from("analisis").remove(fotos);
    return { error };
  };

  if (!esIdValido(atletaId) || !esIdValido(datos.id)) return fallar("Datos inválidos.");
  if (!fotos.every((f) => rutaFotoValida(f, atletaId) && f.startsWith(`${atletaId}/${datos.id}/`))) return fallar("Fotos inválidas.");
  const analisis = validarAnalisis(datos.analisis);
  if (!analisis) return fallar("El análisis no es válido. Vuelve a analizar el video.");
  const hoy = hoyEnColombia();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) || datos.fecha > hoy) return fallar("La fecha no es válida.");
  const propias = String(datos.notas ?? "").trim().slice(0, 3000);
  const notas = propias ? `${propias}\n\n${textoResumen(analisis)}` : textoResumen(analisis);

  const { error } = await supabase.from("test_atleta").insert({
    id: datos.id,
    atleta_id: atletaId,
    tipo: "bikefit",
    fecha: datos.fecha,
    notas: notas.slice(0, 4000),
    analisis,
    fotos: fotos.length ? fotos : null,
  });
  if (error) return fallar("No se pudo guardar el análisis. Inténtalo de nuevo.");
  redirect(`/atletas/${atletaId}/bikefit/${datos.id}`);
}

/** Guarda los rangos de referencia (para todas las modalidades). */
export async function guardarRangosBikefit(rangos: unknown): Promise<{ error?: string; ok?: boolean }> {
  const r = esquemaRangos.safeParse(rangos);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Rangos inválidos." };
  const supabase = await clienteConSesion();
  const { error } = await supabase
    .from("rangos_bikefit")
    .upsert({ id: 1, rangos: r.data, actualizado_en: new Date().toISOString() });
  if (error) return { error: "No se pudieron guardar los rangos." };
  refresh();
  return { ok: true };
}
