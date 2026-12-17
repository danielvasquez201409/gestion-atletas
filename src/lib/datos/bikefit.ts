import "server-only";
import { clienteConSesion } from "./sesion";
import { esIdValido } from "./atletas";
import type { AnalisisGuardado, Rangos } from "@/lib/bikefit";
import { leerRangos, leerRangosTrote, validarAnalisis, validarAnalisisTrote, leerRangosNatacion, validarAnalisisNatacion } from "@/lib/validacion/bikefit";
import type { AnalisisTrote, RangosTrote } from "@/lib/trote";
import type { AnalisisNatacion, RangosNatacion } from "@/lib/natacion";

/** Rangos de referencia del entrenador (o los de partida si nunca los cambió). */
export async function rangosBikefit(): Promise<Rangos> {
  const supabase = await clienteConSesion();
  const { data } = await supabase.from("rangos_bikefit").select("rangos").eq("id", 1).maybeSingle();
  return leerRangos(data?.rangos ?? null);
}

/** Nombre del atleta, o null si no existe. */
export async function nombreDeAtleta(id: string): Promise<string | null> {
  if (!esIdValido(id)) return null;
  const supabase = await clienteConSesion();
  const { data } = await supabase.from("atleta").select("nombre").eq("id", id).maybeSingle();
  return data?.nombre ?? null;
}

export type AnalisisBici = {
  id: string;
  fecha: string;
  notas: string | null;
  analisis: AnalisisGuardado;
  fotos: { url: string; ruta: string }[];
  anterior: { fecha: string; analisis: AnalisisGuardado } | null;
};

/** Un análisis guardado, con enlaces temporales a sus fotos y el anterior de la misma vista. */
export async function analisisBici(atletaId: string, testId: string): Promise<AnalisisBici | null> {
  if (!esIdValido(atletaId) || !esIdValido(testId)) return null;
  const supabase = await clienteConSesion();
  const { data: tests } = await supabase
    .from("test_atleta")
    .select("id, fecha, notas, analisis, fotos, creado_en")
    .eq("atleta_id", atletaId)
    .eq("tipo", "bikefit")
    .not("analisis", "is", null)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false });
  const lista = (tests ?? []).flatMap((t) => {
    const a = validarAnalisis(t.analisis);
    return a ? [{ ...t, analisis: a }] : [];
  });
  const i = lista.findIndex((t) => t.id === testId);
  if (i < 0) return null;
  const actual = lista[i];
  const previo = lista.slice(i + 1).find((t) => t.analisis.vista === actual.analisis.vista);

  let fotos: AnalisisBici["fotos"] = [];
  if (actual.fotos?.length) {
    const { data } = await supabase.storage.from("analisis").createSignedUrls(actual.fotos, 60 * 60);
    fotos = (data ?? []).flatMap((f) => (f.signedUrl && f.path ? [{ url: f.signedUrl, ruta: f.path }] : []));
  }
  return {
    id: actual.id,
    fecha: actual.fecha,
    notas: actual.notas,
    analisis: actual.analisis,
    fotos,
    anterior: previo ? { fecha: previo.fecha, analisis: previo.analisis } : null,
  };
}

// ---------------------------------------------------------------------------
// Trote
// ---------------------------------------------------------------------------

/** Rangos de referencia del trote (o los de partida si nunca se cambiaron). */
export async function rangosTrote(): Promise<RangosTrote> {
  const supabase = await clienteConSesion();
  const { data } = await supabase.from("rangos_trote").select("rangos").eq("id", 1).maybeSingle();
  return leerRangosTrote(data?.rangos ?? null);
}

export type AnalisisTroteGuardado = Omit<AnalisisBici, "analisis" | "anterior"> & {
  analisis: AnalisisTrote;
  anterior: { fecha: string; analisis: AnalisisTrote } | null;
};

/** Un análisis de trote guardado, con sus fotos y el anterior de la misma vista. */
export async function analisisTrote(atletaId: string, testId: string): Promise<AnalisisTroteGuardado | null> {
  if (!esIdValido(atletaId) || !esIdValido(testId)) return null;
  const supabase = await clienteConSesion();
  const { data: tests } = await supabase
    .from("test_atleta")
    .select("id, fecha, notas, analisis, fotos, creado_en")
    .eq("atleta_id", atletaId)
    .eq("tipo", "tecnico_trote")
    .not("analisis", "is", null)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false });
  const lista = (tests ?? []).flatMap((t) => {
    const a = validarAnalisisTrote(t.analisis);
    return a ? [{ ...t, analisis: a }] : [];
  });
  const i = lista.findIndex((t) => t.id === testId);
  if (i < 0) return null;
  const actual = lista[i];
  const previo = lista.slice(i + 1).find((t) => t.analisis.vista === actual.analisis.vista);
  let fotos: AnalisisBici["fotos"] = [];
  if (actual.fotos?.length) {
    const { data } = await supabase.storage.from("analisis").createSignedUrls(actual.fotos, 60 * 60);
    fotos = (data ?? []).flatMap((f) => (f.signedUrl && f.path ? [{ url: f.signedUrl, ruta: f.path }] : []));
  }
  return {
    id: actual.id,
    fecha: actual.fecha,
    notas: actual.notas,
    analisis: actual.analisis,
    fotos,
    anterior: previo ? { fecha: previo.fecha, analisis: previo.analisis } : null,
  };
}

// ---------------------------------------------------------------------------
// Natación
// ---------------------------------------------------------------------------

/** Rangos de referencia de natación (o los de partida si nunca se cambiaron). */
export async function rangosNatacion(): Promise<RangosNatacion> {
  const supabase = await clienteConSesion();
  const { data } = await supabase.from("rangos_natacion").select("rangos").eq("id", 1).maybeSingle();
  return leerRangosNatacion(data?.rangos ?? null);
}

export type AnalisisNatacionGuardado = Omit<AnalisisBici, "analisis" | "anterior"> & {
  analisis: AnalisisNatacion;
  anterior: { fecha: string; analisis: AnalisisNatacion } | null;
};

/** Un análisis de natación guardado, con sus fotos y el anterior de la misma vista. */
export async function analisisNatacion(atletaId: string, testId: string): Promise<AnalisisNatacionGuardado | null> {
  if (!esIdValido(atletaId) || !esIdValido(testId)) return null;
  const supabase = await clienteConSesion();
  const { data: tests } = await supabase
    .from("test_atleta")
    .select("id, fecha, notas, analisis, fotos, creado_en")
    .eq("atleta_id", atletaId)
    .eq("tipo", "tecnico_natacion")
    .not("analisis", "is", null)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false });
  const lista = (tests ?? []).flatMap((t) => {
    const a = validarAnalisisNatacion(t.analisis);
    return a ? [{ ...t, analisis: a }] : [];
  });
  const i = lista.findIndex((t) => t.id === testId);
  if (i < 0) return null;
  const actual = lista[i];
  const previo = lista.slice(i + 1).find((t) => t.analisis.vista === actual.analisis.vista);
  let fotos: AnalisisBici["fotos"] = [];
  if (actual.fotos?.length) {
    const { data } = await supabase.storage.from("analisis").createSignedUrls(actual.fotos, 60 * 60);
    fotos = (data ?? []).flatMap((f) => (f.signedUrl && f.path ? [{ url: f.signedUrl, ruta: f.path }] : []));
  }
  return {
    id: actual.id,
    fecha: actual.fecha,
    notas: actual.notas,
    analisis: actual.analisis,
    fotos,
    anterior: previo ? { fecha: previo.fecha, analisis: previo.analisis } : null,
  };
}
