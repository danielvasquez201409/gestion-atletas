import "server-only";
import { clienteConSesion } from "./sesion";
import { esIdValido } from "./atletas";
import type { Cuadrante, Protocolo } from "@/lib/cuadrantes";

export type TipoActividad = "test" | "carrera" | "entrenamiento";

export type AnalisisCuadrantes = {
  id: string;
  fecha: string;
  tipo: TipoActividad;
  protocolo: Protocolo | null;
  ftp: number;
  cadencia_umbral: number;
  biela_mm: number;
  inicio_s: number;
  fin_s: number;
  potencia_media: number | null;
  segundos_pedaleando: number;
  porcentajes: Record<Cuadrante, number>;
  esfuerzo_5min: boolean | null;
  referencia: { id: string; fecha: string; protocolo: Protocolo | null } | null;
  test_id: string | null;
  imagen: string | null;
  notas: string | null;
};

/** Test de FTP guardado, para usarlo como referencia en carreras y entrenamientos. */
export type TestReferencia = { id: string; fecha: string; protocolo: Protocolo; ftp: number; cadencia_umbral: number };

const COLUMNAS =
  "id, fecha, tipo, protocolo, ftp, cadencia_umbral, biela_mm, inicio_s, fin_s, potencia_media, segundos_pedaleando, q1, q2, q3, q4, esfuerzo_5min, referencia_id, test_id, imagen, notas, creado_en";

type Fila = {
  id: string;
  fecha: string;
  tipo: string;
  protocolo: string | null;
  ftp: number;
  cadencia_umbral: number;
  biela_mm: number;
  inicio_s: number;
  fin_s: number;
  potencia_media: number | null;
  segundos_pedaleando: number;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  esfuerzo_5min: boolean | null;
  referencia_id: string | null;
  test_id: string | null;
  imagen: string | null;
  notas: string | null;
};

function aAnalisis(f: Fila, porId: Map<string, Fila>): AnalisisCuadrantes {
  const ref = f.referencia_id ? porId.get(f.referencia_id) : undefined;
  return {
    id: f.id,
    fecha: f.fecha,
    tipo: f.tipo as TipoActividad,
    protocolo: f.protocolo as Protocolo | null,
    ftp: Number(f.ftp),
    cadencia_umbral: Number(f.cadencia_umbral),
    biela_mm: Number(f.biela_mm),
    inicio_s: f.inicio_s,
    fin_s: f.fin_s,
    potencia_media: f.potencia_media === null ? null : Number(f.potencia_media),
    segundos_pedaleando: f.segundos_pedaleando,
    porcentajes: { q1: Number(f.q1), q2: Number(f.q2), q3: Number(f.q3), q4: Number(f.q4) },
    esfuerzo_5min: f.esfuerzo_5min,
    referencia: ref ? { id: ref.id, fecha: ref.fecha, protocolo: ref.protocolo as Protocolo | null } : null,
    test_id: f.test_id,
    imagen: f.imagen,
    notas: f.notas,
  };
}

/** Todos los análisis por cuadrantes del atleta, del más reciente al más antiguo. */
export async function analisisCuadrantesDe(atletaId: string): Promise<AnalisisCuadrantes[]> {
  if (!esIdValido(atletaId)) return [];
  const supabase = await clienteConSesion();
  const { data } = await supabase
    .from("analisis_cuadrantes")
    .select(COLUMNAS)
    .eq("atleta_id", atletaId)
    .order("fecha", { ascending: false })
    .order("creado_en", { ascending: false });
  const filas = (data ?? []) as Fila[];
  const porId = new Map(filas.map((f) => [f.id, f]));
  return filas.map((f) => aAnalisis(f, porId));
}

/** Tests de FTP del atleta analizados aquí (referencias para carreras y entrenamientos). */
export function testsDeReferencia(analisis: AnalisisCuadrantes[]): TestReferencia[] {
  return analisis.flatMap((a) =>
    a.tipo === "test" && a.protocolo ? [{ id: a.id, fecha: a.fecha, protocolo: a.protocolo, ftp: a.ftp, cadencia_umbral: a.cadencia_umbral }] : [],
  );
}

/** Análisis con enlace temporal (1 h) a la imagen del gráfico. */
export type AnalisisConImagen = AnalisisCuadrantes & { url: string | null };

export async function conImagenes(analisis: AnalisisCuadrantes[]): Promise<AnalisisConImagen[]> {
  const rutas = analisis.flatMap((a) => (a.imagen ? [a.imagen] : []));
  if (!rutas.length) return analisis.map((a) => ({ ...a, url: null }));
  const supabase = await clienteConSesion();
  const { data } = await supabase.storage.from("analisis").createSignedUrls(rutas, 60 * 60);
  const urls = new Map((data ?? []).flatMap((f) => (f.signedUrl && f.path ? [[f.path, f.signedUrl] as const] : [])));
  return analisis.map((a) => ({ ...a, url: a.imagen ? (urls.get(a.imagen) ?? null) : null }));
}

/** Nombre y largo de biela del atleta, o null si no existe. */
export async function atletaParaCuadrantes(id: string): Promise<{ nombre: string; biela_mm: number | null } | null> {
  if (!esIdValido(id)) return null;
  const supabase = await clienteConSesion();
  const { data } = await supabase.from("atleta").select("nombre, biela_mm").eq("id", id).maybeSingle();
  return data ? { nombre: data.nombre, biela_mm: data.biela_mm === null ? null : Number(data.biela_mm) } : null;
}
