"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { hoyEnColombia } from "@/lib/fechas";
import { textoResumenTrote } from "@/lib/trote";
import { esquemaRangosTrote, rutaFotoValida, validarAnalisisTrote } from "@/lib/validacion/bikefit";
import type { DatosAnalisis } from "@/app/(app)/atletas/[id]/bikefit/acciones";

/** Guarda un análisis de video de trote como test técnico de trote (igual que el de bici). */
export async function guardarAnalisisTrote(atletaId: string, datos: DatosAnalisis): Promise<{ error: string }> {
  const supabase = await clienteConSesion();
  const fotos = Array.isArray(datos.fotos) ? datos.fotos.slice(0, 3) : [];
  const fallar = async (error: string) => {
    if (fotos.length) await supabase.storage.from("analisis").remove(fotos);
    return { error };
  };

  if (!esIdValido(atletaId) || !esIdValido(datos.id)) return fallar("Datos inválidos.");
  if (!fotos.every((f) => rutaFotoValida(f, atletaId) && f.startsWith(`${atletaId}/${datos.id}/`))) return fallar("Fotos inválidas.");
  const analisis = validarAnalisisTrote(datos.analisis);
  if (!analisis) return fallar("El análisis no es válido. Vuelve a analizar el video.");
  const hoy = hoyEnColombia();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datos.fecha) || datos.fecha > hoy) return fallar("La fecha no es válida.");
  const propias = String(datos.notas ?? "").trim().slice(0, 3000);
  const notas = propias ? `${propias}\n\n${textoResumenTrote(analisis)}` : textoResumenTrote(analisis);

  const { error } = await supabase.from("test_atleta").insert({
    id: datos.id,
    atleta_id: atletaId,
    tipo: "tecnico_trote",
    fecha: datos.fecha,
    notas: notas.slice(0, 4000),
    analisis,
    fotos: fotos.length ? fotos : null,
  });
  if (error) return fallar("No se pudo guardar el análisis. Inténtalo de nuevo.");
  redirect(`/atletas/${atletaId}/trote/${datos.id}`);
}

/** Guarda los rangos de referencia del trote. */
export async function guardarRangosTrote(rangos: unknown): Promise<{ error?: string; ok?: boolean }> {
  const r = esquemaRangosTrote.safeParse(rangos);
  if (!r.success) return { error: r.error.issues[0]?.message ?? "Rangos inválidos." };
  const supabase = await clienteConSesion();
  const { error } = await supabase.from("rangos_trote").upsert({ id: 1, rangos: r.data, actualizado_en: new Date().toISOString() });
  if (error) return { error: "No se pudieron guardar los rangos." };
  refresh();
  return { ok: true };
}
