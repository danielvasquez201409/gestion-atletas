"use server";

import { redirect } from "next/navigation";
import { clienteConSesion } from "@/lib/datos/sesion";
import { esIdValido } from "@/lib/datos/atletas";
import { hoyEnColombia } from "@/lib/fechas";
import { NOMBRE_PROTOCOLO } from "@/lib/cuadrantes";
import { rutaImagenCuadrantes, validarGuardarCuadrantes } from "@/lib/validacion/cuadrantes";

/**
 * Guarda un análisis por cuadrantes. La imagen del gráfico ya se subió desde el navegador.
 * Si es un test, también queda registrado como test de FTP (y actualiza el FTP del atleta).
 * El largo de biela usado queda en la ficha del atleta.
 */
export async function guardarAnalisisCuadrantes(atletaId: string, entrada: unknown): Promise<{ error: string }> {
  const supabase = await clienteConSesion();
  const r = validarGuardarCuadrantes(entrada);
  const imagen = r.ok && r.datos.con_imagen && esIdValido(atletaId) ? rutaImagenCuadrantes(atletaId, r.datos.id) : null;
  const creados: { test?: string; medida?: string } = {};
  const fallar = async (error: string) => {
    if (creados.test) await supabase.from("test_atleta").delete().eq("id", creados.test);
    if (creados.medida) await supabase.from("medida_atleta").delete().eq("id", creados.medida);
    if (imagen) await supabase.storage.from("analisis").remove([imagen]);
    return { error };
  };

  if (!esIdValido(atletaId)) return fallar("Atleta inválido.");
  if (!r.ok) return fallar(r.error);
  const d = r.datos;
  if (d.fecha > hoyEnColombia()) return fallar("La fecha no puede ser futura.");

  if (d.referencia_id) {
    const { data: ref } = await supabase
      .from("analisis_cuadrantes")
      .select("id")
      .eq("id", d.referencia_id)
      .eq("atleta_id", atletaId)
      .eq("tipo", "test")
      .maybeSingle();
    if (!ref) return fallar("El test de referencia no existe.");
  }

  const { error: eBiela } = await supabase.from("atleta").update({ biela_mm: d.biela_mm }).eq("id", atletaId);
  if (eBiela) return fallar("No se pudo guardar el largo de biela en la ficha.");

  let testId: string | null = null;
  if (d.tipo === "test" && d.protocolo) {
    const { data: medida, error: eMedida } = await supabase
      .from("medida_atleta")
      .insert({ atleta_id: atletaId, tipo: "ftp", valor: d.ftp, fecha: d.fecha })
      .select("id")
      .single();
    if (eMedida) return fallar("No se pudo actualizar el FTP del atleta.");
    creados.medida = medida.id;
    const { data: test, error: eTest } = await supabase
      .from("test_atleta")
      .insert({
        atleta_id: atletaId,
        tipo: "ftp",
        fecha: d.fecha,
        protocolo_ftp: d.protocolo,
        potencia_20: d.protocolo === "20min" && d.potencia_media ? Math.round(d.potencia_media) : null,
        resultado: d.ftp,
        notas: `Desde el análisis por cuadrantes (protocolo ${NOMBRE_PROTOCOLO[d.protocolo]}).`,
        medida_id: medida.id,
      })
      .select("id")
      .single();
    if (eTest) return fallar("No se pudo registrar el test de FTP.");
    creados.test = test.id;
    testId = test.id;
  }

  const { error } = await supabase.from("analisis_cuadrantes").insert({
    id: d.id,
    atleta_id: atletaId,
    fecha: d.fecha,
    tipo: d.tipo,
    protocolo: d.protocolo,
    ftp: d.ftp,
    cadencia_umbral: Math.round(d.cadencia_umbral * 10) / 10,
    biela_mm: d.biela_mm,
    inicio_s: d.inicio_s,
    fin_s: d.fin_s,
    potencia_media: d.potencia_media === null ? null : Math.round(d.potencia_media * 10) / 10,
    segundos_pedaleando: d.segundos_pedaleando,
    q1: d.q1,
    q2: d.q2,
    q3: d.q3,
    q4: d.q4,
    esfuerzo_5min: d.esfuerzo_5min,
    referencia_id: d.referencia_id,
    test_id: testId,
    imagen,
    notas: d.notas.trim() || null,
  });
  if (error) return fallar("No se pudo guardar el análisis. Inténtalo de nuevo.");
  redirect(`/atletas/${atletaId}/cuadrantes/${d.id}`);
}

/**
 * Borra un análisis y su imagen. Con `conTest`, borra también el test de FTP que creó
 * (y su valor en el historial de umbrales).
 */
export async function eliminarAnalisisCuadrantes(atletaId: string, id: string, conTest: boolean) {
  if (!esIdValido(atletaId) || !esIdValido(id)) throw new Error("Datos inválidos.");
  const supabase = await clienteConSesion();
  const { data: a } = await supabase
    .from("analisis_cuadrantes")
    .select("imagen, test_id")
    .eq("id", id)
    .eq("atleta_id", atletaId)
    .maybeSingle();
  if (!a) throw new Error("El análisis no existe.");
  const { error } = await supabase.from("analisis_cuadrantes").delete().eq("id", id);
  if (error) throw new Error("No se pudo borrar. Inténtalo de nuevo.");
  if (a.imagen) await supabase.storage.from("analisis").remove([a.imagen]);
  if (conTest && a.test_id) {
    const { data: test } = await supabase.from("test_atleta").select("medida_id").eq("id", a.test_id).maybeSingle();
    await supabase.from("test_atleta").delete().eq("id", a.test_id);
    if (test?.medida_id) await supabase.from("medida_atleta").delete().eq("id", test.medida_id);
  }

}
