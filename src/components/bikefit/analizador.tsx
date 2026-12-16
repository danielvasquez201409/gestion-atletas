"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Camera, ChevronLeft, ChevronRight, Hand, Pause, Play, Ruler, ScanLine, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ErrorFormulario } from "@/components/formulario/campos";
import { TablaLateral, TablaFrontal } from "@/components/bikefit/resultados";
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
import { articulacionesVisibles, capturarFoto, cuadroMasCercano, dibujar, procesarVideo, type Medicion } from "@/lib/bikefit-video";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { guardarAnalisisBici } from "@/app/(app)/atletas/[id]/bikefit/acciones";
import { cn } from "@/lib/utils";

const FPS = 30;
const MAX_SEGUNDOS = 30;
type Modo = "ver" | "corregir" | "medir";
type Foto = { blob: Blob; url: string; titulo: string };

function Opciones<T extends string>({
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

export function Analizador({ atletaId, nombre, rangos, hoy }: { atletaId: string; nombre: string; rangos: Rangos; hoy: string }) {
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
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [notas, setNotas] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardando, iniciarGuardado] = useTransition();

  // Liberar la memoria del video y de las fotos al cambiar o salir.
  useEffect(() => () => { if (videoUrl) URL.revokeObjectURL(videoUrl); }, [videoUrl]);
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const lado = useMemo(() => (analizado ? ladoVisible(cuadrosRef.current) : "izquierda"), [analizado, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const resumen = useMemo(() => {
    if (!analizado) return null;
    return vista === "lateral"
      ? { vista, datos: resumirLateral(cuadrosRef.current, rangos[modalidad], lado) }
      : { vista, datos: resumirFrontal(cuadrosRef.current) };
  }, [analizado, version, vista, modalidad, rangos, lado]); // eslint-disable-line react-hooks/exhaustive-deps

  const opcionesDibujo = useCallback(
    (t: number) => {
      const lista = cuadrosRef.current;
      const i = analizado ? cuadroMasCercano(lista, t) : -1;
      return {
        cuadro: i >= 0 && Math.abs(lista[i].t - t) < 1 / FPS ? lista[i] : null,
        vista,
        lado,
        recorrido: vista === "frontal" && analizado ? lista : undefined,
        medicion,
      };
    },
    [analizado, vista, lado, medicion],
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
    setVideoUrl(URL.createObjectURL(archivo));
  }

  function alCargar() {
    const v = videoRef.current!;
    setTamano({ w: v.videoWidth, h: v.videoHeight, duracion: v.duration });
    setDesde(0);
    setHasta(Math.min(v.duration, 20));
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
      void v.play();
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
    for (const k of articulacionesVisibles(vista, lado)) {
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
    const titulo = `${nombre} · ${fecha} · ${vista === "lateral" ? NOMBRE_MODALIDAD[modalidad] : "Frontal"} · ${v.currentTime.toFixed(2)} s`;
    const blob = await capturarFoto(v, opcionesDibujo(v.currentTime), titulo);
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
    const analisis: AnalisisGuardado =
      resumen.vista === "lateral"
        ? { version: 1, vista: "lateral", modalidad, rangos: rangos[modalidad], resumen: resumen.datos as ReturnType<typeof resumirLateral> }
        : { version: 1, vista: "frontal", resumen: resumen.datos as ReturnType<typeof resumirFrontal> };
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
      const r = await guardarAnalisisBici(atletaId, { id, fecha, notas, analisis, fotos: rutas });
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
          {vista === "lateral" && (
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
            style={tamano ? { aspectRatio: `${tamano.w} / ${tamano.h}`, maxHeight: "70vh" } : { minHeight: 200 }}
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
              onError={() =>
                setErrorVideo(
                  "Este video no se puede abrir en el navegador. Si es de iPhone, graba con Ajustes → Cámara → Formatos → «Más compatible», o pásalo a MP4.",
                )
              }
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
                    <Input type="number" min={0} step={0.1} value={desde.toFixed(1)} onChange={(e) => setDesde(Math.max(0, Number(e.target.value)))} className="w-20" disabled={ocupado} />
                    <Button type="button" variant="ghost" size="sm" onClick={() => setDesde(tiempo)} disabled={ocupado}>
                      Aquí
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium">Hasta (s)</span>
                  <div className="flex gap-1">
                    <Input type="number" min={0} step={0.1} value={hasta.toFixed(1)} onChange={(e) => setHasta(Math.min(tamano.duracion, Number(e.target.value)))} className="w-20" disabled={ocupado} />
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
                  Se analizan {Math.max(0, duracionTramo).toFixed(1)} s (máximo {MAX_SEGUNDOS} s). Elige un tramo con pedaleo
                  estable. La primera vez tarda más porque descarga el modelo.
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
                    {resumen?.vista === "lateral" && "ejemplo" in resumen.datos && resumen.datos.ejemplo && (
                      <>
                        <Button type="button" variant="outline" size="sm" onClick={() => void irA((resumen.datos as ReturnType<typeof resumirLateral>).ejemplo!.abajo)}>
                          Pedal abajo
                        </Button>
                        <Button type="button" variant="outline" size="sm" onClick={() => void irA((resumen.datos as ReturnType<typeof resumirLateral>).ejemplo!.arriba)}>
                          Pedal arriba
                        </Button>
                      </>
                    )}
                    <Button type="button" size="sm" className="gap-1.5" onClick={tomarFoto} disabled={fotos.length >= 3}>
                      <Camera aria-hidden />
                      Tomar foto ({fotos.length}/3)
                    </Button>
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
                        <Ruler className="inline size-3.5" aria-hidden /> Haz 3 clics: el segundo es el vértice del ángulo.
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
          {resumen.vista === "lateral" ? (
            <TablaLateral resumen={resumen.datos as ReturnType<typeof resumirLateral>} rangos={rangos[modalidad]} modalidad={modalidad} />
          ) : (
            <TablaFrontal resumen={resumen.datos as ReturnType<typeof resumirFrontal>} />
          )}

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
                placeholder="Ej.: Subir sillín 5 mm. Revisar calas del pie izquierdo."
              />
            </div>
          </div>
          <ErrorFormulario mensaje={errorGuardar ?? undefined} />
          <Button type="button" size="lg" className="w-fit" onClick={guardar} disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar en la ficha"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Se guarda como test de bikefit con los resultados, tus notas y las fotos. El video no se guarda.
          </p>
        </div>
      )}
    </div>
  );
}
