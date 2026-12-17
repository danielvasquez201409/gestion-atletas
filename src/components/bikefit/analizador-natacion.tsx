"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Camera, ChevronLeft, ChevronRight, Pause, Play, Plus, Sparkles, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ErrorFormulario } from "@/components/formulario/campos";
import { Opciones } from "@/components/bikefit/analizador";
import { TablaNatacion } from "@/components/bikefit/resultados";
import { capturarFoto, detectarCuadro, etiqueta, mensajeErrorVideo } from "@/lib/bikefit-video";
import type { Lado, Vista } from "@/lib/bikefit";
import {
  INFO_MARCA,
  TIPOS_MARCA,
  ejeDe,
  entradaRespectoEje,
  puntosSugeridos,
  resumirNatacion,
  valorDeMarca,
  type AnalisisNatacion,
  type Marca,
  type PuntoMarca,
  type RangosNatacion,
  type TipoMarca,
} from "@/lib/natacion";
import { crearClienteNavegador } from "@/lib/supabase/navegador";
import { guardarAnalisisNatacion } from "@/app/(app)/atletas/[id]/natacion/acciones";
import { cn } from "@/lib/utils";

/** Paso de "cuadro anterior/siguiente" (los videos de celular suelen ir a 30 o más cuadros por segundo). */
const PASO = 1 / 30;
const MAX_MARCAS = 80;
const COLOR = { borrador: "#22d3ee", guardada: "#a3e635", eje: "#f472b6", punto: "#f8fafc" };

type Foto = { blob: Blob; url: string; titulo: string };

const NOMBRE_LADO: Record<Lado, string> = { izquierda: "Izquierdo", derecha: "Derecho" };

/** Texto del valor de una marca para la lista. */
function textoValor(m: Marca, eje: PuntoMarca[] | null = null): string {
  if (m.tipo === "entrada") {
    const e = eje ? entradaRespectoEje(m.puntos, eje) : null;
    if (!e) return eje ? "—" : "falta el eje";
    return `${Math.abs(e.angulo)}° ${e.angulo >= 0 ? "hacia el eje" : "hacia afuera"}${e.cruza ? " · cruza el eje" : ""}`;
  }
  const v = valorDeMarca(m);
  if (v === null) return "—";
  if (m.tipo === "angulo") return `interno ${v}° · externo ${Math.round((360 - v) * 10) / 10}°`;
  return `${v}°`;
}

/**
 * Arcos del ángulo en el vértice b: el interno (entre los dos segmentos, el menor) lleno y el
 * externo (el resto de la vuelta) punteado, cada uno con su valor.
 */
function dibujarArcos(ctx: CanvasRenderingContext2D, a: PuntoMarca, b: PuntoMarca, c: PuntoMarca, escala: number) {
  const aa = Math.atan2(a.y - b.y, a.x - b.x), ac = Math.atan2(c.y - b.y, c.x - b.x);
  let dif = ac - aa;
  while (dif <= -Math.PI) dif += 2 * Math.PI;
  while (dif > Math.PI) dif -= 2 * Math.PI;
  const interno = Math.abs(dif);
  const radio = Math.max(18 * escala, Math.min(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(c.x - b.x, c.y - b.y)) * 0.35);
  const antihorario = dif < 0;
  // Interno: de a hacia c por el camino corto.
  ctx.fillStyle = "rgba(250,204,21,0.25)";
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 3 * escala;
  ctx.beginPath();
  ctx.moveTo(b.x, b.y);
  ctx.arc(b.x, b.y, radio, aa, ac, antihorario);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(b.x, b.y, radio, aa, ac, antihorario);
  ctx.stroke();
  // Externo: el camino largo, punteado y un poco más afuera.
  ctx.strokeStyle = "#f472b6";
  ctx.lineWidth = 2 * escala;
  ctx.setLineDash([6 * escala, 6 * escala]);
  ctx.beginPath();
  ctx.arc(b.x, b.y, radio * 1.25, aa, ac, !antihorario);
  ctx.stroke();
  ctx.setLineDash([]);
  // Etiquetas sobre la bisectriz de cada arco.
  const medio = aa + dif / 2;
  const gi = Math.round((interno * 180) / Math.PI * 10) / 10;
  const r1 = radio + 22 * escala, r2 = radio * 1.25 + 26 * escala;
  etiqueta(ctx, `${gi}°`, b.x + Math.cos(medio) * r1 - 18 * escala, b.y + Math.sin(medio) * r1, escala);
  etiqueta(ctx, `${Math.round((360 - gi) * 10) / 10}°`, b.x - Math.cos(medio) * r2 - 22 * escala, b.y - Math.sin(medio) * r2, escala);
}

/** Dibuja los puntos de una marca con sus líneas y su valor. */
function dibujarMarca(ctx: CanvasRenderingContext2D, tipo: TipoMarca, puntos: PuntoMarca[], color: string, valor: string | null, eje: PuntoMarca[] | null = null) {
  const escala = Math.max(1, ctx.canvas.width / 1280);
  ctx.lineCap = "round";
  ctx.lineWidth = 4 * escala;
  ctx.strokeStyle = color;
  if (tipo === "eje" && puntos.length === 2) {
    // Recta que atraviesa todo el video por los dos puntos.
    const [p, q] = puntos;
    const L = Math.hypot(ctx.canvas.width, ctx.canvas.height);
    const n = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const ux = (q.x - p.x) / n, uy = (q.y - p.y) / n;
    ctx.strokeStyle = COLOR.eje;
    ctx.lineWidth = 3 * escala;
    ctx.setLineDash([10 * escala, 8 * escala]);
    ctx.beginPath();
    ctx.moveTo(p.x - ux * L, p.y - uy * L);
    ctx.lineTo(p.x + ux * L, p.y + uy * L);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (tipo === "entrada" && puntos.length === 2) {
    const [h, m] = puntos;
    ctx.beginPath();
    ctx.moveTo(h.x, h.y);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();
    // Prolongación punteada hasta donde corta el eje, con un punto en el corte.
    const e = eje ? entradaRespectoEje(puntos, eje) : null;
    if (e?.corte) {
      ctx.setLineDash([4 * escala, 6 * escala]);
      ctx.lineWidth = 2 * escala;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(e.corte.x, e.corte.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = COLOR.eje;
      ctx.beginPath();
      ctx.arc(e.corte.x, e.corte.y, 6 * escala, 0, 2 * Math.PI);
      ctx.fill();
    }
  } else if (puntos.length > 1) {
    ctx.beginPath();
    ctx.moveTo(puntos[0].x, puntos[0].y);
    for (const p of puntos.slice(1)) ctx.lineTo(p.x, p.y);
    ctx.stroke();
  }
  for (const [k, p] of puntos.entries()) {
    ctx.fillStyle = COLOR.punto;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * escala;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 7 * escala, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    if (valor === null) etiqueta(ctx, INFO_MARCA[tipo].puntos[k], p.x + 12 * escala, p.y - 12 * escala, escala);
  }
  if (tipo === "angulo" && puntos.length === 3) {
    dibujarArcos(ctx, puntos[0], puntos[1], puntos[2], escala);
    return;
  }
  if (tipo === "eje") return;
  const ancla = puntos[1];
  if (valor && ancla) etiqueta(ctx, valor, ancla.x + 14 * escala, ancla.y + 6 * escala, escala);
}

export function AnalizadorNatacion({ atletaId, nombre, hoy, rangos }: { atletaId: string; nombre: string; hoy: string; rangos: RangosNatacion }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const arrastreRef = useRef<number | null>(null);
  // El enlace al video se libera solo al elegir otro (liberarlo al desmontar rompe el video al recargar en desarrollo).
  const urlRef = useRef<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [errorVideo, setErrorVideo] = useState<string | null>(null);
  const [tamano, setTamano] = useState<{ w: number; h: number; duracion: number } | null>(null);
  const [tiempo, setTiempo] = useState(0);
  const [reproduciendo, setReproduciendo] = useState(false);
  const [velocidad, setVelocidad] = useState(0.25);
  const [vista, setVista] = useState<Vista>("lateral");
  const [tipo, setTipo] = useState<TipoMarca>("angulo");
  const [lado, setLado] = useState<Lado>("derecha");
  const [borrador, setBorrador] = useState<PuntoMarca[]>([]);
  const [marcas, setMarcas] = useState<Marca[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [sugiriendo, setSugiriendo] = useState(false);
  const [fotos, setFotos] = useState<Foto[]>([]);
  const [notas, setNotas] = useState("");
  const [fecha, setFecha] = useState(hoy);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);
  const [guardando, iniciarGuardado] = useTransition();

  const fotosRef = useRef(fotos);
  useEffect(() => { fotosRef.current = fotos; }, [fotos]);
  useEffect(() => () => fotosRef.current.forEach((f) => URL.revokeObjectURL(f.url)), []);

  const info = INFO_MARCA[tipo];
  const tiposVista = TIPOS_MARCA.filter((t) => INFO_MARCA[t].vistas.includes(vista));
  const marcasVista = useMemo(() => marcas.filter((m) => INFO_MARCA[m.tipo].vistas.includes(vista)), [marcas, vista]);
  const resumen = useMemo(() => resumirNatacion(marcasVista, rangos), [marcasVista, rangos]);
  const angulosLibres = marcasVista.filter((m) => m.tipo === "angulo");
  const eje = vista === "frontal" ? ejeDe(marcasVista) : null;
  const completo = info.puntos.length > 0 && borrador.length === info.puntos.length;

  const dibujo = useCallback(
    (ctx: CanvasRenderingContext2D, t: number) => {
      // El eje y las entradas de mano se ven en todo el video (para compararlas juntas);
      // las demás marcas, solo en su cuadro. El borrador va encima.
      for (const m of marcasVista) {
        const siempre = m.tipo === "entrada" || (m.tipo === "eje" && m.puntos === eje);
        if (m.puntos.length && (siempre || (m.tipo !== "eje" && Math.abs(m.t - t) < PASO / 2))) {
          dibujarMarca(ctx, m.tipo, m.puntos, m.tipo === "eje" ? COLOR.eje : COLOR.guardada, textoValor(m, eje), eje);
        }
      }
      if (borrador.length) {
        const m: Marca = { tipo, t, lado, puntos: borrador };
        dibujarMarca(ctx, tipo, borrador, COLOR.borrador, completo ? textoValor(m, eje) : null, eje);
      }
    },
    [marcasVista, borrador, tipo, lado, completo, eje],
  );

  const redibujar = useCallback(() => {
    const v = videoRef.current, c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!v || !c || !ctx) return;
    ctx.clearRect(0, 0, c.width, c.height);
    dibujo(ctx, v.currentTime);
  }, [dibujo]);

  useEffect(() => redibujar(), [redibujar]);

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
    setTamano(null);
    setMarcas([]);
    setBorrador([]);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = URL.createObjectURL(archivo);
    setVideoUrl(urlRef.current);
  }

  function alCargar() {
    const v = videoRef.current!;
    setTamano({ w: v.videoWidth, h: v.videoHeight, duracion: v.duration });
    v.playbackRate = velocidad;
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

  function alternarReproduccion() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.playbackRate = velocidad;
      v.play().catch(() => setReproduciendo(false));
      setReproduciendo(true);
      setBorrador([]);
    } else {
      v.pause();
      setReproduciendo(false);
      setTiempo(v.currentTime);
    }
  }

  function cambiarTipo(t: TipoMarca) {
    setTipo(t);
    setBorrador([]);
    setAviso(null);
  }

  function puntoDe(ev: React.PointerEvent<HTMLCanvasElement>): PuntoMarca {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((ev.clientX - r.left) / r.width) * c.width, y: ((ev.clientY - r.top) / r.height) * c.height };
  }

  function alPresionar(ev: React.PointerEvent<HTMLCanvasElement>) {
    if (!info.puntos.length || reproduciendo) return;
    const p = puntoDe(ev);
    // Mientras falten puntos, cada clic pone el siguiente (aunque caiga cerca de otro, como la
    // mano junto al hombro). Con todos puestos, un clic cerca de uno lo arrastra.
    if (borrador.length < info.puntos.length) {
      setBorrador((b) => [...b, p]);
      return;
    }
    const radio = (20 * canvasRef.current!.width) / canvasRef.current!.getBoundingClientRect().width;
    let cerca = -1, mejor = radio;
    borrador.forEach((b, i) => {
      const d = Math.hypot(b.x - p.x, b.y - p.y);
      if (d < mejor) { mejor = d; cerca = i; }
    });
    if (cerca >= 0) {
      arrastreRef.current = cerca;
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } else {
      // Con los puntos completos, un clic lejos empieza una medición nueva.
      setBorrador([p]);
    }
  }

  function alMover(ev: React.PointerEvent<HTMLCanvasElement>) {
    const k = arrastreRef.current;
    if (k === null) return;
    const p = puntoDe(ev);
    setBorrador((b) => b.map((x, i) => (i === k ? p : x)));
  }

  async function sugerir() {
    const v = videoRef.current;
    if (!v) return;
    setSugiriendo(true);
    setAviso(null);
    try {
      const pts = await detectarCuadro(v);
      const idx = puntosSugeridos(tipo, lado);
      if (!pts || idx.some((i) => (pts[i]?.visible ?? 0) < 0.3)) {
        setAviso("No se encontraron bien los puntos en este cuadro: márcalos tú con clics.");
        if (pts) setBorrador(idx.map((i) => ({ x: pts[i].x, y: pts[i].y })));
      } else {
        setBorrador(idx.map((i) => ({ x: pts[i].x, y: pts[i].y })));
      }
    } catch {
      setAviso("No se pudo cargar el detector (la primera vez necesita internet). Marca los puntos con clics.");
    } finally {
      setSugiriendo(false);
    }
  }

  function agregar() {
    const v = videoRef.current;
    if (!v || marcas.length >= MAX_MARCAS) return;
    if (info.puntos.length && !completo) return;
    const m: Marca = { tipo, t: Math.round(v.currentTime * 1000) / 1000, lado, puntos: info.puntos.length ? borrador : [] };
    // Hay un solo eje: el nuevo reemplaza al anterior.
    setMarcas((lista) => [...lista.filter((x) => tipo !== "eje" || x.tipo !== "eje"), m].sort((a, b) => a.t - b.t));
    setBorrador([]);
    setAviso(null);
  }

  async function tomarFoto() {
    const v = videoRef.current;
    if (!v || fotos.length >= 3) return;
    const titulo = `${nombre} · ${fecha} · Crol ${vista} · ${v.currentTime.toFixed(2)} s`;
    const blob = await capturarFoto(v, (ctx) => dibujo(ctx, v.currentTime), titulo);
    setFotos((f) => [...f, { blob, url: URL.createObjectURL(blob), titulo }]);
  }

  function guardar() {
    const analisis: AnalisisNatacion = { version: 1, deporte: "natacion", vista, rangos, resumen };
    // Los ángulos medidos libremente no tienen rango: van a las notas.
    const medidos = angulosLibres.length ? `Ángulos medidos: ${angulosLibres.map((m) => `${m.t.toFixed(2)} s → ${textoValor(m)}`).join("; ")}.` : "";
    const notasFinal = [notas.trim(), medidos].filter(Boolean).join("\n\n");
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
      const r = await guardarAnalisisNatacion(atletaId, { id, fecha, notas: notasFinal, analisis, fotos: rutas });
      if (r?.error) setErrorGuardar(r.error);
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="video-natacion" className="text-sm font-medium">
            Video
          </label>
          <Input id="video-natacion" type="file" accept="video/*" onChange={(ev) => elegirArchivo(ev.target.files?.[0])} />
          <p className="text-xs text-muted-foreground">El video se ve en este computador y no se sube a ninguna parte.</p>
          <ErrorFormulario mensaje={errorVideo ?? undefined} />
        </div>
        <Opciones
          nombre="Vista"
          valor={vista}
          alCambiar={(v) => {
            setVista(v);
            cambiarTipo(v === "lateral" ? "angulo" : "eje");
          }}
          opciones={[{ valor: "lateral", etiqueta: "Lateral (desde el borde)" }, { valor: "frontal", etiqueta: "Frontal" }]}
        />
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
                className={cn("absolute inset-0 size-full touch-none", info.puntos.length && !reproduciendo ? "cursor-crosshair" : "pointer-events-none")}
                onPointerDown={alPresionar}
                onPointerMove={alMover}
                onPointerUp={() => { arrastreRef.current = null; }}
                onPointerCancel={() => { arrastreRef.current = null; }}
              />
            )}
          </div>

          {tamano && (
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" variant="outline" size="icon" onClick={() => void irA(tiempo - PASO)} aria-label="Cuadro anterior">
                  <ChevronLeft aria-hidden />
                </Button>
                <Button type="button" size="icon" onClick={alternarReproduccion} aria-label={reproduciendo ? "Pausar" : "Reproducir"}>
                  {reproduciendo ? <Pause aria-hidden /> : <Play aria-hidden />}
                </Button>
                <Button type="button" variant="outline" size="icon" onClick={() => void irA(tiempo + PASO)} aria-label="Cuadro siguiente">
                  <ChevronRight aria-hidden />
                </Button>
                <input
                  type="range"
                  min={0}
                  max={tamano.duracion}
                  step={PASO}
                  value={tiempo}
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

              {/* Marcar */}
              <div className="flex flex-col gap-3 rounded-xl border bg-card p-3">
                <div className="flex flex-wrap gap-6">
                  <Opciones nombre="Qué marcar" valor={tipo} alCambiar={cambiarTipo} opciones={tiposVista.map((t) => ({ valor: t, etiqueta: INFO_MARCA[t].nombre }))} />
                  {tipo !== "angulo" && tipo !== "eje" && (
                    <Opciones
                      nombre={tipo === "respiracion" ? "Lado al que respira" : "Brazo"}
                      valor={lado}
                      alCambiar={(l) => { setLado(l); setBorrador([]); }}
                      opciones={[{ valor: "izquierda", etiqueta: "Izquierdo" }, { valor: "derecha", etiqueta: "Derecho" }]}
                    />
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {info.ayuda}{" "}
                  {info.puntos.length > 0 &&
                    (completo
                      ? "Arrastra un punto si no quedó bien. Puedes agregarla a la lista o tomar una foto."
                      : `Pausa en el cuadro y haz clic en: ${info.puntos[borrador.length]}.`)}
                </p>
                {tipo === "entrada" && !eje && (
                  <p className="text-sm text-amber-700 dark:text-amber-400">Primero marca el «Eje del cuerpo»: la entrada se mide respecto a él.</p>
                )}
                {aviso && <p className="text-sm text-amber-700 dark:text-amber-400">{aviso}</p>}
                <div className="flex flex-wrap gap-2">
                  {info.puntos.length > 0 && (
                    <>
                      {tipo !== "angulo" && tipo !== "eje" && (
                        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={sugerir} disabled={sugiriendo || reproduciendo}>
                          <Sparkles aria-hidden />
                          {sugiriendo ? "Buscando…" : "Sugerir puntos"}
                        </Button>
                      )}
                      <Button type="button" variant="ghost" size="sm" className="gap-1.5" onClick={() => setBorrador((b) => b.slice(0, -1))} disabled={!borrador.length}>
                        <Undo2 aria-hidden />
                        Deshacer punto
                      </Button>
                    </>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    className="gap-1.5"
                    onClick={agregar}
                    disabled={(info.puntos.length > 0 && !completo) || marcas.length >= MAX_MARCAS}
                  >
                    <Plus aria-hidden />
                    {info.puntos.length ? "Agregar a la lista" : "Marcar aquí"}
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={tomarFoto} disabled={fotos.length >= 3}>
                    <Camera aria-hidden />
                    Tomar foto ({fotos.length}/3)
                  </Button>
                </div>
              </div>

              {marcasVista.length > 0 && (
                <div className="overflow-x-auto rounded-xl border bg-card p-3">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="py-1 pr-3 font-medium">Tiempo</th>
                        <th className="py-1 pr-3 font-medium">Marca</th>
                        <th className="py-1 pr-3 font-medium">Lado</th>
                        <th className="py-1 pr-3 font-medium">Valor</th>
                        <th className="py-1" />
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {marcasVista.map((m) => (
                        <tr key={`${m.t}-${m.tipo}-${m.lado}-${m.puntos[0]?.x ?? 0}`}>
                          <td className="py-1.5 pr-3">
                            <button type="button" className="tabular-nums underline-offset-2 hover:underline" onClick={() => void irA(m.t)}>
                              {m.t.toFixed(2)} s
                            </button>
                          </td>
                          <td className="py-1.5 pr-3">{INFO_MARCA[m.tipo].nombre}</td>
                          <td className="py-1.5 pr-3">{m.tipo === "angulo" || m.tipo === "eje" ? "—" : NOMBRE_LADO[m.lado]}</td>
                          <td className="py-1.5 pr-3 tabular-nums">{m.puntos.length && m.tipo !== "eje" ? textoValor(m, eje) : "—"}</td>
                          <td className="py-1.5 text-right">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              aria-label="Quitar marca"
                              onClick={() => setMarcas((lista) => lista.filter((x) => x !== m))}
                            >
                              <Trash2 aria-hidden />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {videoUrl && (
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-4">
          <h2 className="text-lg font-semibold">Resultados</h2>
          <TablaNatacion resumen={resumen} rangos={rangos} />
          {angulosLibres.length > 0 && (
            <p className="text-sm">
              <span className="font-medium">Ángulos medidos:</span>{" "}
              {angulosLibres.map((m) => `${m.t.toFixed(2)} s → ${textoValor(m)}`).join(" · ")}
              <span className="text-xs text-muted-foreground"> (se guardan en las notas)</span>
            </p>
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
                    onClick={() =>
                      setFotos((lista) => {
                        URL.revokeObjectURL(lista[i].url);
                        return lista.filter((_, k) => k !== i);
                      })
                    }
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
              <label htmlFor="fecha-natacion" className="text-sm font-medium">
                Fecha
              </label>
              <Input id="fecha-natacion" type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="notas-natacion" className="text-sm font-medium">
                Notas y recomendaciones
              </label>
              <Textarea
                id="notas-natacion"
                rows={3}
                maxLength={3000}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Ej.: Terminar el empuje antes de sacar la mano. Entrar la mano por delante del hombro."
              />
            </div>
          </div>
          <ErrorFormulario mensaje={errorGuardar ?? undefined} />
          <Button type="button" size="lg" className="w-fit" onClick={guardar} disabled={guardando || (!marcasVista.length && !fotos.length)}>
            {guardando ? "Guardando…" : "Guardar en la ficha"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Se guarda como test de técnica de natación con los resultados de la vista elegida, tus notas y las fotos. El video
            no se guarda.
          </p>
        </div>
      )}
    </div>
  );
}
