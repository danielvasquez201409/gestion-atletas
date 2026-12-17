"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, FileUp, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, ErrorFormulario, Selector } from "@/components/formulario/campos";
import { leerFit } from "@/lib/fit";
import { bytesDeFit } from "@/lib/archivo-fit";
import {
  AVISO_RAMPA,
  CUADRANTES,
  INFO_CUADRANTE,
  NOMBRE_PROTOCOLO,
  PROTOCOLOS,
  analizarCuadrantes,
  cadenciaMedia,
  detectarRampa,
  detectarTramo,
  esfuerzo5Previo,
  faltantes,
  formatearDuracion,
  ftpSugerido,
  leerDuracion,
  mejorVentana,
  porSegundo,
  potenciaMedia,
  referenciaPorFecha,
  type Protocolo,
  type Segundo,
} from "@/lib/cuadrantes";
import { dibujarCuadrantes, lienzoAPng } from "@/lib/cuadrantes-grafico";
import { formatearFechaCorta, hoyEnColombia } from "@/lib/fechas";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { rutaImagenCuadrantes } from "@/lib/validacion/cuadrantes";
import { guardarAnalisisCuadrantes } from "@/app/(app)/atletas/[id]/cuadrantes/acciones";
import type { TestReferencia, TipoActividad } from "@/lib/datos/cuadrantes";
import { cn } from "@/lib/utils";
import { porcentaje } from "./textos";

const TIPOS: { valor: TipoActividad; etiqueta: string }[] = [
  { valor: "test", etiqueta: "Test de FTP" },
  { valor: "carrera", etiqueta: "Carrera" },
  { valor: "entrenamiento", etiqueta: "Entrenamiento" },
];

const AYUDA_PROTOCOLO: Record<Protocolo, string> = {
  "20min": "FTP = 95 % de la potencia media de los 20 min continuos más fuertes.",
  rampa: "FTP = 75 % del mejor minuto. La cadencia de umbral la indicas tú.",
  manual: "Escribe tú el FTP.",
};

type Props = {
  atletaId: string;
  nombre: string;
  bielaMm: number | null;
  referencias: TestReferencia[];
};

const numero = (texto: string): number | null => {
  const v = Number(texto.replace(",", ".").trim());
  return texto.trim() && Number.isFinite(v) ? v : null;
};
const decimal = (v: number, d = 1) => String(Math.round(v * 10 ** d) / 10 ** d).replace(".", ",");

export function AnalizadorCuadrantes({ atletaId, nombre, bielaMm, referencias }: Props) {
  // Archivo
  const [archivo, setArchivo] = useState<string | null>(null);
  const [serie, setSerie] = useState<Segundo[] | null>(null);
  const [errorArchivo, setErrorArchivo] = useState<string | null>(null);
  const [leyendo, setLeyendo] = useState(false);

  // Opciones
  const [tipo, setTipo] = useState<TipoActividad>("test");
  const [protocolo, setProtocolo] = useState<Protocolo>("20min");
  const [fecha, setFecha] = useState("");
  const [inicio, setInicio] = useState(0);
  const [fin, setFin] = useState(0);
  const [refElegida, setRefElegida] = useState<string | null>(null);

  // Valores editables: null = usar el sugerido
  const [ftpTexto, setFtpTexto] = useState<string | null>(null);
  const [cadTexto, setCadTexto] = useState<string | null>(null);
  const [bielaTexto, setBielaTexto] = useState(bielaMm ? decimal(bielaMm) : "");
  const [esfuerzo5, setEsfuerzo5] = useState<boolean | null>(null);
  const [notas, setNotas] = useState("");

  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardando, iniciarGuardado] = useTransition();
  const lienzo = useRef<HTMLCanvasElement>(null);

  const total = serie?.length ?? 0;
  const ultimo20 = useMemo(() => referencias.find((r) => r.protocolo === "20min") ?? null, [referencias]);
  const referencia = useMemo(() => {
    if (tipo === "test") return null;
    if (refElegida) return referencias.find((r) => r.id === refElegida) ?? null;
    return fecha ? referenciaPorFecha(referencias, fecha) : null;
  }, [tipo, refElegida, referencias, fecha]);

  /** Tramo por defecto según el tipo y el protocolo. */
  function tramoPorDefecto(s: Segundo[], t: TipoActividad, p: Protocolo): [number, number] {
    if (t === "test" && p === "20min") {
      const v = detectarTramo(s, "20min");
      if (v) return [v.inicio, v.fin];
    }
    if (t === "test" && p === "rampa") {
      const v = detectarRampa(s);
      if (v) return [v.inicio, v.fin];
    }
    return [0, s.length];
  }

  function reiniciarEditados() {
    setFtpTexto(null);
    setCadTexto(null);
    setEsfuerzo5(null);
  }

  function cambiarTipoProtocolo(t: TipoActividad, p: Protocolo) {
    setTipo(t);
    setProtocolo(p);
    reiniciarEditados();
    setRefElegida(null);
    if (serie) {
      const [a, b] = tramoPorDefecto(serie, t, p);
      setInicio(a);
      setFin(b);
    }
  }

  async function abrirArchivo(f: File | undefined) {
    if (!f) return;
    setErrorArchivo(null);
    setSerie(null);
    setArchivo(f.name);
    setLeyendo(true);
    try {
      if (!/\.(fit|fit\.gz|gz|zip)$/i.test(f.name)) {
        throw new Error("Elige un archivo .fit, .fit.gz o .zip (se exporta desde Garmin Connect, Strava, Wahoo o TrainingPeaks).");
      }
      const actividad = leerFit(await bytesDeFit(f));
      const s = porSegundo(actividad.muestras);
      const falta = faltantes(s);
      if (falta.length) {
        const textos = {
          potencia: "no tiene datos de potencia (hace falta un medidor de potencia o un rodillo inteligente)",
          cadencia: "no tiene datos de cadencia (hace falta un sensor de cadencia o un medidor que la registre)",
        };
        throw new Error(`El archivo ${falta.map((x) => textos[x]).join(" y ")}. Sin eso no se puede hacer el análisis por cuadrantes.`);
      }
      setSerie(s);
      setFecha(hoyEnColombia(actividad.inicio));
      const [a, b] = tramoPorDefecto(s, tipo, protocolo);
      setInicio(a);
      setFin(b);
      reiniciarEditados();
      setRefElegida(null);
    } catch (e) {
      setErrorArchivo(e instanceof Error ? e.message : "No se pudo leer el archivo.");
    } finally {
      setLeyendo(false);
    }
  }

  // Sugerencias a partir del tramo (o del test de referencia)
  const sugerido = useMemo(() => {
    const vacio = { ftp: null as number | null, cadencia: null as number | null, media: null as number | null, mejorMinuto: null as number | null };
    if (!serie || fin <= inicio) return vacio;
    const media = potenciaMedia(serie, inicio, fin);
    if (tipo !== "test") return { ...vacio, media, ftp: referencia?.ftp ?? null, cadencia: referencia?.cadencia_umbral ?? null };
    if (protocolo === "20min") return { ...vacio, media, ftp: media ? ftpSugerido("20min", media) : null, cadencia: cadenciaMedia(serie, inicio, fin) };
    if (protocolo === "rampa") {
      const mejor = mejorVentana(serie.slice(inicio, fin), 60);
      return { ...vacio, media, mejorMinuto: mejor?.media ?? null, ftp: mejor ? ftpSugerido("rampa", mejor.media) : null, cadencia: ultimo20?.cadencia_umbral ?? null };
    }
    return { ...vacio, media, cadencia: cadenciaMedia(serie, inicio, fin) };
  }, [serie, inicio, fin, tipo, protocolo, referencia, ultimo20]);

  const ftpValor = ftpTexto === null ? sugerido.ftp : numero(ftpTexto);
  const cadValor = cadTexto === null ? sugerido.cadencia : numero(cadTexto);
  const biela = numero(bielaTexto);
  const cincoPrevio = useMemo(
    () => (serie && tipo === "test" && protocolo === "20min" && sugerido.media ? esfuerzo5Previo(serie, inicio, sugerido.media) : null),
    [serie, tipo, protocolo, inicio, sugerido.media],
  );
  const esfuerzo5Valor = tipo === "test" && protocolo === "20min" ? (esfuerzo5 ?? cincoPrevio?.sugerido ?? false) : null;

  const analisis = useMemo(() => {
    if (!serie) return null;
    if (!biela) return { error: "Falta el largo de biela del atleta: escríbelo arriba (por ejemplo 172,5)." };
    if (biela < 140 || biela > 200) return { error: "El largo de biela debe estar entre 140 y 200 mm." };
    if (!ftpValor) return { error: tipo === "test" ? "Escribe el FTP." : "Elige un test de referencia o escribe el FTP." };
    if (!cadValor) return { error: protocolo === "rampa" && tipo === "test" ? "Escribe la cadencia de umbral del atleta." : "Escribe la cadencia de umbral." };
    try {
      return { resultado: analizarCuadrantes(serie, { inicio, fin, ftp: ftpValor, cadenciaUmbral: cadValor, bielaMm: biela }) };
    } catch (e) {
      return { error: e instanceof Error ? e.message : "No se pudo calcular." };
    }
  }, [serie, biela, ftpValor, cadValor, inicio, fin, tipo, protocolo]);

  const esRampa = tipo === "test" && protocolo === "rampa";
  const etiquetaTipo = TIPOS.find((t) => t.valor === tipo)!.etiqueta;
  const subtitulo = [
    tipo === "test" ? `Protocolo ${NOMBRE_PROTOCOLO[protocolo]}` : referencia ? `Test del ${formatearFechaCorta(referencia.fecha)} (${NOMBRE_PROTOCOLO[referencia.protocolo]})` : "FTP escrito a mano",
    ftpValor ? `FTP ${Math.round(ftpValor)} W` : null,
    cadValor ? `Cadencia umbral ${decimal(cadValor)} rpm` : null,
    biela ? `Biela ${decimal(biela)} mm` : null,
    `Tramo ${formatearDuracion(inicio)}–${formatearDuracion(fin)}`,
  ]
    .filter(Boolean)
    .join(" · ");

  useEffect(() => {
    if (!lienzo.current || !analisis || !("resultado" in analisis) || !analisis.resultado || !ftpValor) return;
    dibujarCuadrantes(lienzo.current, {
      resultado: analisis.resultado,
      ftp: ftpValor,
      titulo: `${nombre} · ${etiquetaTipo} · ${fecha ? formatearFechaCorta(fecha) : ""}`,
      subtitulo,
      aviso: esRampa ? AVISO_RAMPA : null,
    });
  }, [analisis, ftpValor, nombre, etiquetaTipo, fecha, subtitulo, esRampa]);

  function guardar() {
    if (!analisis || !("resultado" in analisis) || !analisis.resultado || !lienzo.current || !ftpValor || !cadValor || !biela) return;
    const r = analisis.resultado;
    setErrorGuardar(null);
    iniciarGuardado(async () => {
      const id = crypto.randomUUID();
      const supabase = crearClienteNavegador();
      let png: Blob;
      try {
        png = await lienzoAPng(lienzo.current!);
      } catch {
        setErrorGuardar("No se pudo crear la imagen del gráfico.");
        return;
      }
      const ruta = rutaImagenCuadrantes(atletaId, id);
      const { error } = await supabase.storage.from("analisis").upload(ruta, png, { contentType: "image/png" });
      if (error) {
        setErrorGuardar("No se pudo subir la imagen del gráfico. Revisa la conexión e inténtalo de nuevo.");
        return;
      }
      const res = await guardarAnalisisCuadrantes(atletaId, {
        id,
        fecha,
        tipo,
        protocolo: tipo === "test" ? protocolo : null,
        ftp: Math.round(ftpValor),
        cadencia_umbral: Math.round(cadValor * 10) / 10,
        biela_mm: Math.round(biela * 10) / 10,
        inicio_s: inicio,
        fin_s: fin,
        potencia_media: sugerido.media,
        segundos_pedaleando: r.segundosPedaleando,
        ...r.porcentajes,
        esfuerzo_5min: esfuerzo5Valor,
        referencia_id: tipo === "test" ? null : (referencia?.id ?? null),
        con_imagen: true,
        notas,
      });
      if (res?.error) setErrorGuardar(res.error);
    });
  }

  const listo = analisis && "resultado" in analisis && analisis.resultado;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Archivo y tipo */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Archivo .fit (también .fit.gz o .zip)" htmlFor="archivo-fit" error={errorArchivo ?? undefined} ayuda="Se lee en este equipo: el archivo no se sube ni se guarda.">
            <Input id="archivo-fit" type="file" accept=".fit,.gz,.zip" disabled={leyendo || guardando} onChange={(e) => abrirArchivo(e.target.files?.[0])} />
          </Campo>
          <Campo etiqueta="Tipo" htmlFor="tipo-actividad">
            <Selector id="tipo-actividad" value={tipo} opciones={TIPOS} onChange={(e) => cambiarTipoProtocolo(e.target.value as TipoActividad, protocolo)} />
          </Campo>
        </div>
        {tipo === "test" && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-medium">Protocolo</legend>
            <div className="flex flex-wrap gap-2">
              {PROTOCOLOS.map((p) => (
                <Button key={p} type="button" size="sm" variant={protocolo === p ? "default" : "outline"} onClick={() => cambiarTipoProtocolo(tipo, p)}>
                  {NOMBRE_PROTOCOLO[p]}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{AYUDA_PROTOCOLO[protocolo]}</p>
          </fieldset>
        )}
        {leyendo && <p className="text-sm text-muted-foreground">Leyendo {archivo}…</p>}
        {!serie && !leyendo && !errorArchivo && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <FileUp className="size-4" aria-hidden />
            Abre el .fit de la actividad para empezar.
          </p>
        )}
      </div>

      {serie && (
        <>
          {/* 2. Tramo */}
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-medium">Tramo analizado</h2>
              <p className="text-sm text-muted-foreground">
                {archivo} · {formatearDuracion(total)} en total
              </p>
            </div>
            <GraficoPotencia serie={serie} inicio={inicio} fin={fin} />
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
              <ControlTiempo etiqueta="Inicio" id="tramo-inicio" valor={inicio} max={total} onChange={(v) => setInicio(Math.min(v, fin - 1))} />
              <ControlTiempo etiqueta="Fin" id="tramo-fin" valor={fin} max={total} onChange={(v) => setFin(Math.max(v, inicio + 1))} />
              {tipo === "test" && protocolo !== "manual" && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    const [a, b] = tramoPorDefecto(serie, tipo, protocolo);
                    setInicio(a);
                    setFin(b);
                    reiniciarEditados();
                  }}
                >
                  <Wand2 className="size-4" aria-hidden />
                  Detectar de nuevo
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {tipo === "test" && protocolo === "20min" && "Detectado: los 20 min continuos con mayor potencia media. "}
              {tipo === "test" && protocolo === "rampa" && "Detectado: desde que la potencia empieza a subir minuto a minuto hasta el fallo (mejor minuto). "}
              Ajusta el inicio y el fin para dejar fuera el calentamiento y la vuelta a la calma. Duración: {formatearDuracion(fin - inicio)}
              {sugerido.media !== null && ` · Potencia media ${Math.round(sugerido.media)} W`}
              {sugerido.mejorMinuto !== null && ` · Mejor minuto ${Math.round(sugerido.mejorMinuto)} W`}
            </p>
          </div>

          {/* 3. Valores */}
          <div className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
            <Campo etiqueta="Fecha" htmlFor="fecha-analisis" ayuda="Sale del archivo.">
              <Input id="fecha-analisis" type="date" value={fecha} max={hoyEnColombia()} onChange={(e) => setFecha(e.target.value)} />
            </Campo>
            {tipo !== "test" && (
              <Campo
                etiqueta="Test de referencia"
                htmlFor="referencia"
                ayuda={referencias.length ? "Por defecto, el más reciente anterior a la fecha." : "Aún no hay tests analizados: escribe el FTP y la cadencia."}
              >
                <Selector
                  id="referencia"
                  value={referencia?.id ?? ""}
                  vacio="Ninguno (escribir a mano)"
                  opciones={referencias.map((r) => ({ valor: r.id, etiqueta: `${formatearFechaCorta(r.fecha)} · ${NOMBRE_PROTOCOLO[r.protocolo]} · ${r.ftp} W` }))}
                  onChange={(e) => {
                    setRefElegida(e.target.value || "ninguno");
                    setFtpTexto(null);
                    setCadTexto(null);
                  }}
                />
              </Campo>
            )}
            <Campo
              etiqueta="FTP (W)"
              htmlFor="ftp"
              ayuda={
                tipo === "test" && protocolo === "20min"
                  ? "95 % de la media del tramo. Puedes cambiarlo."
                  : tipo === "test" && protocolo === "rampa"
                    ? "75 % del mejor minuto. Puedes cambiarlo."
                    : tipo === "test"
                      ? "Escríbelo tú."
                      : "Del test de referencia. Puedes cambiarlo."
              }
            >
              <Input id="ftp" inputMode="numeric" value={ftpTexto ?? (sugerido.ftp ? String(sugerido.ftp) : "")} onChange={(e) => setFtpTexto(e.target.value)} />
            </Campo>
            <Campo
              etiqueta="Cadencia de umbral (rpm)"
              htmlFor="cadencia"
              ayuda={
                esRampa
                  ? ultimo20
                    ? `Indícala tú. Sugerida: la del último test de 20 min (${formatearFechaCorta(ultimo20.fecha)}).`
                    : "Indícala tú: en la rampa no se puede calcular."
                  : tipo === "test"
                    ? "Media del tramo sin ceros. Puedes cambiarla."
                    : "Del test de referencia. Puedes cambiarla."
              }
            >
              <Input
                id="cadencia"
                inputMode="decimal"
                value={cadTexto ?? (sugerido.cadencia ? decimal(sugerido.cadencia) : "")}
                onChange={(e) => setCadTexto(e.target.value)}
              />
            </Campo>
            <Campo etiqueta="Largo de biela (mm)" htmlFor="biela" ayuda={bielaMm ? "De la ficha del atleta." : "Se guardará en la ficha del atleta."}>
              <Input id="biela" inputMode="decimal" placeholder="172,5" value={bielaTexto} onChange={(e) => setBielaTexto(e.target.value)} />
            </Campo>
            {tipo === "test" && protocolo === "20min" && (
              <fieldset className="flex flex-col gap-1.5 sm:col-span-2">
                <legend className="mb-1.5 text-sm font-medium">¿Hubo un esfuerzo máximo de 5 min antes de los 20 min?</legend>
                <div className="flex gap-2">
                  {[true, false].map((v) => (
                    <Button key={String(v)} type="button" size="sm" variant={esfuerzo5Valor === v ? "default" : "outline"} onClick={() => setEsfuerzo5(v)}>
                      {v ? "Sí" : "No"}
                    </Button>
                  ))}
                </div>
                {cincoPrevio && (
                  <p className="text-xs text-muted-foreground">
                    Mejores 5 min antes del tramo: {cincoPrevio.media} W
                    {esfuerzo5 === null && ` (propuesto: ${cincoPrevio.sugerido ? "sí" : "no"}; confírmalo)`}.
                  </p>
                )}
              </fieldset>
            )}
          </div>

          {/* 4. Gráfico */}
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
            {esRampa && (
              <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {AVISO_RAMPA}.
              </p>
            )}
            {analisis && "error" in analisis && <ErrorFormulario mensaje={analisis.error} />}
            <canvas ref={lienzo} className={cn("h-auto w-full rounded-lg border", !listo && "hidden")} aria-label="Gráfico de cuadrantes: fuerza en el pedal contra velocidad del pedal" />
            {listo && (
              <>
                <TablaPorcentajes porcentajes={analisis.resultado.porcentajes} />
                <p className="text-xs text-muted-foreground">
                  {formatearDuracion(analisis.resultado.segundosPedaleando)} pedaleando (se excluyen los segundos con potencia o cadencia en 0 o vacías). Cruce:{" "}
                  {decimal(analisis.resultado.cruce.aepf)} N y {decimal(analisis.resultado.cruce.cpv, 3)} m/s.
                </p>
              </>
            )}
          </div>

          {/* 5. Guardar */}
          <div className="flex flex-col gap-3 rounded-xl border bg-card p-4">
            <Campo etiqueta="Notas" htmlFor="notas-cuadrantes">
              <Textarea id="notas-cuadrantes" rows={3} maxLength={4000} value={notas} onChange={(e) => setNotas(e.target.value)} />
            </Campo>
            {tipo === "test" && (
              <p className="text-xs text-muted-foreground">Al guardar, también queda como test de FTP en «Tests» y actualiza el FTP del atleta (y sus zonas).</p>
            )}
            <ErrorFormulario mensaje={errorGuardar ?? undefined} />
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={!listo || guardando || !fecha} onClick={guardar}>
                {guardando ? "Guardando…" : "Guardar análisis"}
              </Button>
              <Link href={`/atletas/${atletaId}/cuadrantes`} className="self-center text-sm text-muted-foreground hover:text-foreground">
                Cancelar
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Porcentaje del tiempo pedaleando en cada cuadrante. */
export function TablaPorcentajes({ porcentajes, comparar }: { porcentajes: Record<(typeof CUADRANTES)[number], number>; comparar?: Record<(typeof CUADRANTES)[number], number> }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {CUADRANTES.map((q) => (
        <div key={q} className="rounded-lg border px-3 py-2">
          <p className="text-sm font-medium">
            {INFO_CUADRANTE[q].nombre} <span className="text-lg font-semibold tabular-nums">{porcentaje(porcentajes[q])} %</span>
            {comparar && (
              <span className="ml-1 text-xs text-muted-foreground tabular-nums">
                ({porcentajes[q] - comparar[q] >= 0 ? "+" : ""}
                {decimal(porcentajes[q] - comparar[q])})
              </span>
            )}
          </p>
          <p className="text-xs text-muted-foreground">{INFO_CUADRANTE[q].descripcion}</p>
        </div>
      ))}
    </div>
  );
}

function ControlTiempo({ etiqueta, id, valor, max, onChange }: { etiqueta: string; id: string; valor: number; max: number; onChange: (v: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {etiqueta}
      </label>
      <div className="flex items-center gap-2">
        <input type="range" min={0} max={max} value={valor} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-primary" aria-label={`${etiqueta} (deslizador)`} />
        <Input
          id={id}
          className="w-24 tabular-nums"
          value={texto ?? formatearDuracion(valor)}
          onChange={(e) => setTexto(e.target.value)}
          onBlur={() => {
            const v = texto === null ? null : leerDuracion(texto);
            if (v !== null) onChange(Math.min(Math.max(0, v), max));
            setTexto(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
        />
      </div>
    </div>
  );
}

/** Potencia de toda la actividad (media de 10 s), con el tramo resaltado. */
function GraficoPotencia({ serie, inicio, fin }: { serie: Segundo[]; inicio: number; fin: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const columnas = useMemo(() => {
    const n = 600;
    const paso = Math.max(1, serie.length / n);
    return Array.from({ length: Math.ceil(serie.length / paso) }, (_, i) => {
      const a = Math.floor(i * paso), b = Math.min(serie.length, Math.floor((i + 1) * paso));
      let s = 0;
      for (let k = a; k < b; k++) s += serie[k].potencia ?? 0;
      return { a, b, media: b > a ? s / (b - a) : 0 };
    });
  }, [serie]);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ancho = 1200, alto = 220;
    c.width = ancho;
    c.height = alto;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, ancho, alto);
    const max = Math.max(100, ...columnas.map((x) => x.media)) * 1.1;
    const X = (s: number) => (s / serie.length) * ancho;
    ctx.fillStyle = "rgba(37,125,224,0.10)";
    ctx.fillRect(X(inicio), 0, X(fin) - X(inicio), alto);
    for (const col of columnas) {
      const dentro = col.b > inicio && col.a < fin;
      ctx.fillStyle = dentro ? "#257de0" : "#b8b8b8";
      const h = (col.media / max) * (alto - 10);
      ctx.fillRect(X(col.a), alto - h, Math.max(1, X(col.b) - X(col.a) - 0.5), h);
    }
    ctx.strokeStyle = "#191919";
    ctx.lineWidth = 2;
    for (const s of [inicio, fin]) {
      ctx.beginPath();
      ctx.moveTo(X(s), 0);
      ctx.lineTo(X(s), alto);
      ctx.stroke();
    }
  }, [columnas, inicio, fin, serie.length]);

  return <canvas ref={ref} className="h-28 w-full rounded-md border bg-white" aria-label="Potencia de la actividad con el tramo resaltado" />;
}
