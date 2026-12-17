"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Camera, ChevronLeft, ChevronRight, Hand, Pause, Play, Ruler, ScanLine, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ErrorFormulario } from "@/components/formulario/campos";
import { TablaLateral, TablaFrontal, TablaTroteFrontal, TablaTroteLateral } from "@/components/bikefit/resultados";
import {
  MODALIDADES,
  NOMBRE_MODALIDAD,
  ladoVisible,
  resumirFrontal,
  resumirLateral,
  type AnalisisGuardado,
  type Cuadro,
  type Modalidad,
  type Punto,
  type Rangos,
  type Vista,
} from "@/lib/bikefit";
import { articulacionesVisibles, capturarFoto, cuadroMasCercano, dibujar, procesarVideo, type Deporte, type Medicion, mensajeErrorVideo } from "@/lib/bikefit-video";
import {
  resumirTroteFrontal,
  resumirTroteLateral,
  type AnalisisTrote,
  type RangosTrote,
  type ResumenTroteFrontal,
  type ResumenTroteLateral,
} from "@/lib/trote";
import { guardarAnalisisTrote } from "@/app/(app)/atletas/[id]/trote/acciones";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { guardarAnalisisBici } from "@/app/(app)/atletas/[id]/bikefit/acciones";
import { cn } from "@/lib/utils";

/** Cuadros por segundo analizados, tramo máximo y tramo por defecto de cada deporte. */
const AJUSTES: Record<Deporte, { fps: number; max: number; defecto: number; tramo: string }> = {
  bici: { fps: 30, max: 30, defecto: 20, tramo: "pedaleo estable" },
  // En trote el pie está en el piso 0,2–0,3 s: hacen falta más cuadros, y 10 s dan unas 28 pisadas.
  trote: { fps: 60, max: 15, defecto: 10, tramo: "carrera estable" },
};

type ResumenUI =
  | { tipo: "bici-lateral"; datos: ReturnType<typeof resumirLateral> }
  | { tipo: "bici-frontal"; datos: ReturnType<typeof resumirFrontal> }
  | { tipo: "trote-lateral"; datos: ResumenTroteLateral }
  | { tipo: "trote-frontal"; datos: ResumenTroteFrontal };

/** Momentos a los que se puede saltar en el video para revisar o tomar fotos. */
function momentosDe(r: ResumenUI | null): { etiqueta: string; t: number }[] {
  if (!r) return [];
  switch (r.tipo) {
    case "bici-lateral":
      return r.datos.ejemplo ? [{ etiqueta: "Pedal abajo", t: r.datos.ejemplo.abajo }, { etiqueta: "Pedal arriba", t: r.datos.ejemplo.arriba }] : [];
    case "trote-lateral":
      return r.datos.ejemplo
        ? [
            { etiqueta: "Contacto", t: r.datos.ejemplo.contacto },
            { etiqueta: "Apoyo medio", t: r.datos.ejemplo.apoyo },
            ...(r.datos.ejemplo.flexion ? [{ etiqueta: `Rodilla máx. (${r.datos.ejemplo.flexion.grados}°)`, t: r.datos.ejemplo.flexion.t }] : []),
            { etiqueta: "Despegue", t: r.datos.ejemplo.despegue },
          ]
        : [];
    case "trote-frontal":
      return [
        ...(r.datos.ejemplo.izquierda !== undefined ? [{ etiqueta: "Apoyo izquierdo", t: r.datos.ejemplo.izquierda }] : []),
        ...(r.datos.ejemplo.derecha !== undefined ? [{ etiqueta: "Apoyo derecho", t: r.datos.ejemplo.derecha }] : []),
      ];
    default:
      return [];
  }
}

type PropsAnalizador = { atletaId: string; nombre: string; hoy: string } & (
  | { deporte: "bici"; rangos: Rangos }
  | { deporte: "trote"; rangos: RangosTrote }
);
type Modo = "ver" | "corregir" | "medir";
type Foto = { blob: Blob; url: string; titulo: string };

/**
 * Campo de segundos que deja escribir libremente (42, 42,5 o 42.5). El valor se aplica mientras se
 * escribe si es un número; al salir del campo se muestra con un decimal.
 */
function CampoSegundos({ valor, alCambiar, etiqueta, disabled }: { valor: number; alCambiar: (v: number) => void; etiqueta: string; disabled?: boolean }) {
  const [texto, setTexto] = useState<string | null>(null);
  const mostrado = texto ?? valor.toFixed(1).replace(".", ",");
  return (
    <Input
      type="text"
      inputMode="decimal"
      aria-label={etiqueta}
      value={mostrado}
      onFocus={(e) => { setTexto(mostrado); e.currentTarget.select(); }}
      onChange={(e) => {
        setTexto(e.target.value);
        const n = Number(e.target.value.trim().replace(",", "."));
        if (e.target.value.trim() !== "" && Number.isFinite(n)) alCambiar(n);
      }}
      onBlur={() => setTexto(null)}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      className="w-20"
      disabled={disabled}
    />
  );
}

export function Opciones<T extends string>({
  nombre,
  valor,
  opciones,
  alCambiar,
  deshabilitado,
}: {
  nombre: string;
  valor: T;
  opciones: { valor: T; etiqueta: string }[];
  alCambiar: (v: T) => void;
  deshabilitado?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">{nombre}</span>
      <div className="flex w-fit gap-1 rounded-lg bg-muted p-1" role="radiogroup" aria-label={nombre}>
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            role="radio"
            aria-checked={valor === o.valor}
            disabled={deshabilitado}
            onClick={() => alCambiar(o.valor)}
            className={cn(
              "rounded-md px-3 py-1 text-sm font-medium transition-colors disabled:opacity-50",
              valor === o.valor ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {o.etiqueta}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Analizador(props: PropsAnalizador) {
  const { atletaId, nombre, hoy, deporte } = props;
  const { fps: FPS, max: MAX_SEGUNDOS, defecto, tramo } = AJUSTES[deporte];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cuadrosRef = useRef<Cuadro[]>([]);
  const arrastreRef = useRef<{ cuadro: number; punto: number } | null>(null);
  const canceladoRef = useRef(false);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [errorVideo, setErrorVideo] = useState<string | null>(null);
  const [tamano, setTamano] = useState<{ w: number; h: number; duracion: number } | null>(null);
  const [vista, setVista] = useState<Vista>("lateral");
  const [modalidad, setModalidad] = useState<Modalidad>("ruta");
  const [desde, setDesde] = useState(0);
  const [hasta, setHasta] = useState(0);
  const [progreso, setProgreso] = useState<number | null>(null);
  const [errorAnalisis, setErrorAnalisis] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [analizado, setAnalizado] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [velocidad, setVelocidad] = useState(0.5);
  const [modo, setModo] = useState<Modo>("ver");
  const [medicion, setMedicion] = useState<Medicion>([]);
  const [verTalon, setVerTalon] = useState(true);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [notas, setNotas] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardando, iniciarGuardado] = useTransition();

  // Liberar la memoria del video y de las fotos al cambiar o salir.
  // El enlace al video se libera solo al elegir otro (liberarlo al desmontar rompe el video al recargar en desarrollo).
  const urlRef = useRef<string | null>(null);
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const lado = useMemo(() => (analizado ? ladoVisible(cuadrosRef.current) : "izquierda"), [analizado, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const resumen = useMemo((): ResumenUI | null => {
    if (!analizado) return null;
    const c = cuadrosRef.current;
    if (props.deporte === "trote") {
      return vista === "lateral"
        ? { tipo: "trote-lateral", datos: resumirTroteLateral(c, props.rangos, lado) }
        : { tipo: "trote-frontal", datos: resumirTroteFrontal(c) };
    }
    return vista === "lateral"
      ? { tipo: "bici-lateral", datos: resumirLateral(c, props.rangos[modalidad], lado) }
      : { tipo: "bici-frontal", datos: resumirFrontal(c) };
  }, [analizado, version, vista, modalidad, props.deporte, props.rangos, lado]); // eslint-disable-line react-hooks/exhaustive-deps
  const momentos = momentosDe(resumen);

  // Trayectoria del talón (trote lateral): la última zancada (dos pasos) hasta el cuadro actual.
  const conTalon = deporte === "trote" && vista === "lateral" && analizado && verTalon;
  const cadencia = resumen?.tipo === "trote-lateral" ? resumen.datos.metricas.cadencia?.promedio : undefined;
  const zancada = cadencia ? 120 / cadencia : 0.7;

  const opcionesDibujo = useCallback(
    (t: number) => {
      const lista = cuadrosRef.current;
      const i = analizado ? cuadroMasCercano(lista, t) : -1;
      return {
        cuadro: i >= 0 && Math.abs(lista[i].t - t) < 1 / FPS ? lista[i] : null,
        vista,
        lado,
        deporte,
        recorrido: vista === "frontal" && analizado ? lista : undefined,
        talon: conTalon && i >= 0 ? lista.filter((c) => c.t <= t + 1e-6 && c.t >= t - zancada) : undefined,
        medicion,
      };
    },
    [analizado, vista, lado, medicion, deporte, FPS, conTalon, zancada],
  );

  const redibujar = useCallback(() => {
    const video = videoRef.current, canvas = canvasRef.current;
    if (!video || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    dibujar(ctx, opcionesDibujo(video.currentTime));
  }, [opcionesDibujo]);

  useEffect(() => {
    redibujar();
  }, [redibujar, version]);

  // Mientras se reproduce, redibuja en cada cuadro.
  useEffect(() => {
    if (!reproduciendo) return;
    let id = 0;
    const paso = () => {
      const v = videoRef.current;
      if (v) {
        setTiempo(v.currentTime);
        redibujar();
      }
      id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [reproduciendo, redibujar]);

  function elegirArchivo(archivo: File | undefined) {
    if (!archivo) return;
    setErrorVideo(null);
    setAnalizado(false);
    cuadrosRef.current = [];
    setMedicion([]);
    setTamano(null);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(archivo);
    setVideoUrl(urlRef.current);
  }

  function alCargar() {
    const v = videoRef.current!;
    setTamano({ w: v.videoWidth, h: v.videoHeight, duracion: v.duration });
    setDesde(0);
    setHasta(Math.min(v.duration, defecto));
    v.playbackRate = velocidad;
  }

  async function analizar() {
    const video = videoRef.current;
    if (!video || !tamano) return;
    const fin = Math.min(hasta, desde + MAX_SEGUNDOS, tamano.duracion);
    if (fin - desde < 2) {
      setErrorAnalisis("Elige un tramo de al menos 2 segundos.");
      return;
    }
    setErrorAnalisis(null);
    setAnalizado(false);
    setReproduciendo(false);
    canceladoRef.current = false;
    setProgreso(0);
    try {
      const resultado = await procesarVideo(video, { desde, hasta: fin, fps: FPS }, setProgreso, () => canceladoRef.current);
      if (canceladoRef.current) return;
      if (resultado.filter((c) => c.puntos).length < resultado.length * 0.5) {
        setErrorAnalisis("No se detectó a la persona en buena parte del video. Revisa la luz, el encuadre y que se vea el cuerpo completo.");
      }
      cuadrosRef.current = resultado;
      setAnalizado(true);
      setVersion((x) => x + 1);
      await irA(desde);
    } catch {
      setErrorAnalisis("No se pudo cargar el detector. Revisa tu conexión a internet (la primera vez descarga el modelo) y vuelve a intentarlo.");
    } finally {
      setProgreso(null);
    }
  }

  async function irA(t: number) {
    const v = videoRef.current;
    if (!v) return;
    v.pause();
    setReproduciendo(false);
    await new Promise<void>((resolve) => {
      v.addEventListener("seeked", () => resolve(), { once: true });
      v.currentTime = Math.max(0, Math.min(t, v.duration));
    });
    setTiempo(v.currentTime);
    redibujar();
  }

  function pasoCuadro(direccion: 1 | -1) {
    const v = videoRef.current;
    if (!v) return;
    const lista = cuadrosRef.current;
    if (analizado && lista.length) {
      const i = Math.max(0, Math.min(lista.length - 1, cuadroMasCercano(lista, v.currentTime) + direccion));
      void irA(lista[i].t);
    } else {
      void irA(v.currentTime + direccion / FPS);
    }
  }

  function alternarReproduccion() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.playbackRate = velocidad;
      v.play().catch(() => setReproduciendo(false));
      setReproduciendo(true);
    } else {
      v.pause();
      setReproduciendo(false);
      setTiempo(v.currentTime);
    }
  }

  /** Coordenadas del puntero en píxeles del video. */
  function puntoDe(ev: React.PointerEvent<HTMLCanvasElement>): Punto {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * c.width, y: ((ev.clientY - r.top) / r.height) * c.height, visible: 1 };
  }

  function alPresionar(ev: React.PointerEvent<HTMLCanvasElement>) {
    const p = puntoDe(ev);
    if (modo === "medir") {
      setMedicion((m) => (m.length >= 3 ? [p] : [...m, p]));
      return;
    }
    if (modo !== "corregir" || !analizado) return;
    const lista = cuadrosRef.current;
    const i = cuadroMasCercano(lista, videoRef.current!.currentTime);
    const pts = lista[i]?.puntos;
    if (!pts) return;
    const radio = (30 * canvasRef.current!.width) / canvasRef.current!.getBoundingClientRect().width;
    let mejor = -1, distancia = radio;
    for (const k of articulacionesVisibles(vista, lado, deporte)) {
      const d = Math.hypot(pts[k].x - p.x, pts[k].y - p.y);
      if (d < distancia) { distancia = d; mejor = k; }
    }
    if (mejor >= 0) {
      arrastreRef.current = { cuadro: i, punto: mejor };
      ev.currentTarget.setPointerCapture(ev.pointerId);
    }
  }

  function alMover(ev: React.PointerEvent<HTMLCanvasElement>) {
    const a = arrastreRef.current;
    if (!a) return;
    const pts = cuadrosRef.current[a.cuadro].puntos!;
    pts[a.punto] = puntoDe(ev);
    redibujar();
  }

  function alSoltar() {
    if (arrastreRef.current) {
      arrastreRef.current = null;
      setVersion((x) => x + 1);
    }
  }

  async function tomarFoto() {
    const v = videoRef.current;
    if (!v || fotos.length >= 3) return;
    const que = deporte === "trote" ? `Trote ${vista}` : vista === "lateral" ? NOMBRE_MODALIDAD[modalidad] : "Bici frontal";
    const titulo = `${nombre} · ${fecha} · ${que} · ${v.currentTime.toFixed(2)} s`;
    const blob = await capturarFoto(v, (ctx) => dibujar(ctx, opcionesDibujo(v.currentTime)), titulo);
    setFotos((f) => [...f, { blob, url: URL.createObjectURL(blob), titulo }]);
  }

  function quitarFoto(i: number) {
    setFotos((f) => {
      URL.revokeObjectURL(f[i].url);
      return f.filter((_, k) => k !== i);
    });
  }

  function guardar() {
    if (!resumen) return;
    let analisis: AnalisisGuardado | AnalisisTrote;
    switch (resumen.tipo) {
      case "bici-lateral":
        analisis = { version: 1, vista: "lateral", modalidad, rangos: (props.rangos as Rangos)[modalidad], resumen: resumen.datos };
        break;
      case "bici-frontal":
        analisis = { version: 1, vista: "frontal", resumen: resumen.datos };
        break;
      case "trote-lateral":
        analisis = { version: 1, deporte: "trote", vista: "lateral", rangos: props.rangos as RangosTrote, resumen: resumen.datos };
        break;
      case "trote-frontal":
        analisis = { version: 1, deporte: "trote", vista: "frontal", resumen: resumen.datos };
        break;
    }
    setErrorGuardar(null);
    iniciarGuardado(async () => {
      const id = crypto.randomUUID();
      const supabase = crearClienteNavegador();
      const rutas: string[] = [];
      for (const [k, f] of fotos.entries()) {
        const ruta = `${atletaId}/${id}/${k + 1}.jpg`;
        const { error } = await supabase.storage.from("analisis").upload(ruta, f.blob, { contentType: "image/jpeg" });
        if (error) {
          if (rutas.length) await supabase.storage.from("analisis").remove(rutas);
          setErrorGuardar("No se pudieron subir las fotos. Inténtalo de nuevo.");
          return;
        }
        rutas.push(ruta);
      }
      const datos = { id, fecha, notas, analisis, fotos: rutas };
      const r = deporte === "trote" ? await guardarAnalisisTrote(atletaId, datos) : await guardarAnalisisBici(atletaId, datos);
      if (r?.error) setErrorGuardar(r.error);
    });
  }

  const ocupado = progreso !== null;
  const duracionTramo = Math.min(hasta, desde + MAX_SEGUNDOS) - desde;

  return (
    <div className="flex flex-col gap-5">
      {/* 1. Video y opciones */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="video-bici" className="text-sm font-medium">
            Video
          </label>
          <Input
            id="video-bici"
            type="file"
            accept="video/*"
            disabled={ocupado}
            onChange={(ev) => elegirArchivo(ev.target.files?.[0])}
          />
          <p className="text-xs text-muted-foreground">El video se analiza en este computador y no se sube a ninguna parte.</p>
          <ErrorFormulario mensaje={errorVideo ?? undefined} />
        </div>
        <div className="flex flex-wrap gap-6">
          <Opciones
            nombre="Vista"
            valor={vista}
            deshabilitado={ocupado}
            alCambiar={(v) => { setVista(v); setMedicion([]); setVersion((x) => x + 1); }}
            opciones={[{ valor: "lateral", etiqueta: "Lateral" }, { valor: "frontal", etiqueta: "Frontal" }]}
          />
          {deporte === "bici" && vista === "lateral" && (
            <Opciones
              nombre="Modalidad"
              valor={modalidad}
              deshabilitado={ocupado}
              alCambiar={setModalidad}
              opciones={MODALIDADES.map((m) => ({ valor: m, etiqueta: NOMBRE_MODALIDAD[m] }))}
            />
          )}
        </div>
      </div>

      {videoUrl && (
        <div className="flex flex-col gap-3">
          <div
            className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-xl bg-black"
            style={tamano ? { aspectRatio: `${tamano.w} / ${tamano.h}`, width: `min(100%, calc(70vh * ${tamano.w / tamano.h}))` } : { minHeight: 200 }}
          >
            <video
              ref={videoRef}
              src={videoUrl}
              muted
              playsInline
              preload="auto"
              className="absolute inset-0 size-full"
              onLoadedMetadata={alCargar}
              onSeeked={() => { setTiempo(videoRef.current!.currentTime); redibujar(); }}
              onEnded={() => setReproduciendo(false)}
              onError={(e) => setErrorVideo(mensajeErrorVideo(e.currentTarget))}
            />
            {tamano && (
              <canvas
                ref={canvasRef}
                width={tamano.w}
                height={tamano.h}
                className={cn("absolute inset-0 size-full touch-none", modo === "ver" ? "pointer-events-none" : "cursor-crosshair")}
                onPointerDown={alPresionar}
                onPointerMove={alMover}
                onPointerUp={alSoltar}
                onPointerCancel={alSoltar}
              />
            )}
          </div>

          {tamano && (
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
              {/* Controles del video */}
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="icon" onClick={() => pasoCuadro(-1)} aria-label="Cuadro anterior" disabled={ocupado}>
                  <ChevronLeft aria-hidden />
                </Button>
                <Button type="button" size="icon" onClick={alternarReproduccion} aria-label={reproduciendo ? "Pausar" : "Reproducir"} disabled={ocupado}>
                  {reproduciendo ? <Pause aria-hidden /> : <Play aria-hidden />}
                </Button>
                <Button type="button" variant="outline" size="icon" onClick={() => pasoCuadro(1)} aria-label="Cuadro siguiente" disabled={ocupado}>
                  <ChevronRight aria-hidden />
                </Button>
                <input
                  type="range"
                  min={0}
                  max={tamano.duracion}
                  step={1 / FPS}
                  value={tiempo}
                  disabled={ocupado}
                  onChange={(ev) => void irA(Number(ev.target.value))}
                  className="min-w-40 flex-1 accent-primary"
                  aria-label="Posición del video"
                />
                <span className="w-24 text-right text-sm tabular-nums">
                  {tiempo.toFixed(2)} / {tamano.duracion.toFixed(1)} s
                </span>
                <select
                  value={velocidad}
                  onChange={(ev) => {
                    const v = Number(ev.target.value);
                    setVelocidad(v);
                    if (videoRef.current) videoRef.current.playbackRate = v;
                  }}
                  className="h-8 rounded-md border bg-background px-2 text-sm"
                  aria-label="Velocidad"
                >
                  {[0.1, 0.25, 0.5, 1].map((v) => (
                    <option key={v} value={v}>
                      {v}×
                    </option>
                  ))}
                </select>
              </div>

              {/* Tramo y análisis */}
              <div className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3">
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium">Desde (s)</span>
                  <div className="flex gap-1">
                    <CampoSegundos valor={desde} alCambiar={(v) => setDesde(Math.max(0, v))} etiqueta="Desde (s)" disabled={ocupado} />
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDesde(tiempo)} disabled={ocupado}>
                      Aquí
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium">Hasta (s)</span>
                  <div className="flex gap-1">
                    <CampoSegundos valor={hasta} alCambiar={(v) => setHasta(Math.min(tamano.duracion, Math.max(0, v)))} etiqueta="Hasta (s)" disabled={ocupado} />
                    <Button type="button" variant="ghost" size="sm" onClick={() => setHasta(tiempo)} disabled={ocupado}>
                      Aquí
                    </Button>
                  </div>
                </div>
                {ocupado ? (
                  <div className="flex flex-1 items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary transition-all" style={{ width: `${Math.round((progreso ?? 0) * 100)}%` }} />
                    </div>
                    <span className="text-sm tabular-nums">{Math.round((progreso ?? 0) * 100)} %</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => (canceladoRef.current = true)}>
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <Button type="button" size="lg" className="gap-1.5" onClick={analizar}>
                    <ScanLine aria-hidden />
                    {analizado ? "Analizar de nuevo" : "Analizar"}
                  </Button>
                )}
                <p className="w-full text-xs text-muted-foreground">
                  Se analizan {Math.max(0, duracionTramo).toFixed(1)} s (máximo {MAX_SEGUNDOS} s). Elige un tramo de {tramo}. La primera vez tarda más porque descarga el modelo.
                </p>
                <ErrorFormulario mensaje={errorAnalisis ?? undefined} />
              </div>

              {/* Herramientas */}
              {analizado && (
                <div className="flex flex-wrap items-center gap-2">
                  <Opciones
                    nombre="Herramienta"
                    valor={modo}
                    alCambiar={(m) => { setModo(m); if (m !== "medir") setMedicion([]); }}
                    opciones={[
                      { valor: "ver", etiqueta: "Ver" },
                      { valor: "corregir", etiqueta: "Corregir puntos" },
                      { valor: "medir", etiqueta: "Medir ángulo" },
                    ]}
                  />
                  <div className="flex flex-wrap gap-2 self-end">
                    {momentos.map((m) => (
                      <Button key={m.etiqueta} type="button" variant="outline" size="sm" onClick={() => void irA(m.t)}>
                        {m.etiqueta}
                      </Button>
                    ))}
                    <Button type="button" size="sm" className="gap-1.5" onClick={tomarFoto} disabled={fotos.length >= 3}>
                      <Camera aria-hidden />
                      Tomar foto ({fotos.length}/3)
                    </Button>
                    {deporte === "trote" && vista === "lateral" && (
                      <Button type="button" variant={verTalon ? "secondary" : "outline"} size="sm" aria-pressed={verTalon} onClick={() => setVerTalon((v) => !v)}>
                        Trayectoria del talón
                      </Button>
                    )}
                    {medicion.length > 0 && (
                      <Button type="button" variant="ghost" size="sm" className="gap-1" onClick={() => setMedicion([])}>
                        <X aria-hidden /> Borrar medición
                      </Button>
                    )}
                  </div>
                  <p className="w-full text-xs text-muted-foreground">
                    {modo === "corregir" && (
                      <>
                        <Hand className="inline size-3.5" aria-hidden /> Pausa en un cuadro y arrastra el punto mal ubicado. Los
                        resultados se recalculan.
                      </>
                    )}
                    {modo === "medir" && (
                      <>
                        <Ruler className="inline size-3.5" aria-hidden /> Haz 3 clics: el segundo es el vértice. Muestra el ángulo interno (amarillo) y el externo (rosado).
                      </>
                    )}
                    {modo === "ver" && "Avanza cuadro por cuadro con las flechas. Los puntos rojos son de baja confianza."}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Resultados */}
      {resumen && (
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
          <h2 className="text-lg font-semibold">Resultados</h2>
          {resumen.tipo === "bici-lateral" && (
            <TablaLateral resumen={resumen.datos} rangos={(props.rangos as Rangos)[modalidad]} modalidad={modalidad} />
          )}
          {resumen.tipo === "bici-frontal" && <TablaFrontal resumen={resumen.datos} />}
          {resumen.tipo === "trote-lateral" && <TablaTroteLateral resumen={resumen.datos} rangos={props.rangos as RangosTrote} />}
          {resumen.tipo === "trote-frontal" && <TablaTroteFrontal resumen={resumen.datos} />}

          {fotos.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-3">
              {fotos.map((f, i) => (
                <figure key={f.url} className="relative overflow-hidden rounded-lg border">
                  {/* eslint-disable-next-line @next/next/no-img-element -- imagen local recién capturada */}
                  <img src={f.url} alt={f.titulo} className="w-full" />
                  <Button
                    type="button"
                    variant="secondary"
                    size="icon-sm"
                    className="absolute top-1 right-1"
                    onClick={() => quitarFoto(i)}
                    aria-label="Quitar foto"
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </figure>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="fecha-analisis" className="text-sm font-medium">
                Fecha
              </label>
              <Input id="fecha-analisis" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="notas-analisis" className="text-sm font-medium">
                Notas y recomendaciones
              </label>
              <Textarea
                id="notas-analisis"
                rows={3}
                maxLength={3000}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder={deporte === "trote" ? "Ej.: Subir la cadencia un 5 %. Trabajar la estabilidad de cadera." : "Ej.: Subir sillín 5 mm. Revisar calas del pie izquierdo."}
              />
            </div>
          </div>
          <ErrorFormulario mensaje={errorGuardar ?? undefined} />
          <Button type="button" size="lg" className="w-fit" onClick={guardar} disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar en la ficha"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Se guarda como test {deporte === "trote" ? "técnico de trote" : "de bikefit"} con los resultados, tus notas y las fotos. El video no se guarda.
          </p>
        </div>
      )}
    </div>
  );
}
