/**
 * Tests del atleta: tipos, vigencia (cuánto tiempo sirve un test antes de repetirlo),
 * cálculos (CSS, FTP, ritmo de 5 km) y validación del formulario.
 * Funciones puras, sin acceso a la base.
 */
import { diferenciaEnDias, partesFecha, sumarDias, type FechaISO } from "@/lib/fechas";
import { formatearTiempo, leerTiempo } from "@/lib/tiempos";
import { MEDIDAS, formatearRitmo, leerRitmo, type TipoMedida } from "@/lib/medidas";
import { validarTestCss } from "@/lib/zonas";

export const TIPOS_TEST = ["css", "ftp", "5k", "tecnico_natacion", "bikefit", "tecnico_trote"] as const;
export type TipoTest = (typeof TIPOS_TEST)[number];

type DefinicionTest = {
  etiqueta: string;
  deporte: "Natación" | "Ciclismo" | "Trote";
  /** Semanas que el test sigue al día; después hay que repetirlo. */
  semanasVigencia: number;
  /** Umbral de la ficha que actualiza el test, si alguno. */
  actualiza?: TipoMedida;
  /** Explicación corta del protocolo, para el formulario. */
  ayuda: string;
};

export const TESTS: Record<TipoTest, DefinicionTest> = {
  css: {
    etiqueta: "Velocidad crítica (CSS)",
    deporte: "Natación",
    semanasVigencia: 8,
    actualiza: "ritmo_umbral_natacion",
    ayuda: "400 m y 200 m a máximo esfuerzo sostenido, con descanso completo. CSS = (400 − 200) ÷ 2. Actualiza el ritmo umbral de natación.",
  },
  ftp: {
    etiqueta: "FTP",
    deporte: "Ciclismo",
    semanasVigencia: 8,
    actualiza: "ftp",
    ayuda: "Potencia media de 20 minutos a máximo esfuerzo sostenido. FTP = 95 % de esa potencia. Actualiza el FTP.",
  },
  "5k": {
    etiqueta: "Test 5 km",
    deporte: "Trote",
    semanasVigencia: 8,
    ayuda: "5 km a máximo esfuerzo sostenido. Se guarda el tiempo y el ritmo medio por km.",
  },
  tecnico_natacion: {
    etiqueta: "Técnica de natación",
    deporte: "Natación",
    semanasVigencia: 20,
    ayuda: "Anota lo que observaste y lo que debe corregir.",
  },
  bikefit: {
    etiqueta: "Bikefit y posición de pedaleo",
    deporte: "Ciclismo",
    semanasVigencia: 20,
    ayuda: "Anota las medidas y ajustes de la bici y lo que observaste del pedaleo.",
  },
  tecnico_trote: {
    etiqueta: "Técnica de trote",
    deporte: "Trote",
    semanasVigencia: 20,
    ayuda: "Anota lo que observaste y lo que debe corregir.",
  },
};

export const esTipoTest = (valor: string): valor is TipoTest => (TIPOS_TEST as readonly string[]).includes(valor);
export const esTecnico = (tipo: TipoTest) => tipo === "tecnico_natacion" || tipo === "bikefit" || tipo === "tecnico_trote";

/** Días antes del vencimiento en que un test se marca "por vencer". */
export const DIAS_AVISO = 14;

export type EstadoTest =
  | { estado: "sin_registro" }
  | { estado: "al_dia" | "por_vencer" | "vencido"; dias: number; vence: FechaISO; diasParaVencer: number };

/** Estado de un test según la fecha del último que se hizo. */
export function estadoTest(tipo: TipoTest, ultimaFecha: FechaISO | null, hoy: FechaISO): EstadoTest {
  if (!ultimaFecha) return { estado: "sin_registro" };
  const vigencia = TESTS[tipo].semanasVigencia * 7;
  const dias = diferenciaEnDias(ultimaFecha, hoy);
  const diasParaVencer = vigencia - dias;
  const estado = diasParaVencer < 0 ? "vencido" : diasParaVencer <= DIAS_AVISO ? "por_vencer" : "al_dia";
  return { estado, dias, vence: sumarDias(ultimaFecha, vigencia), diasParaVencer };
}

/** Prioridad para ordenar: primero lo más atrasado. */
export function prioridad(e: EstadoTest): number {
  if (e.estado === "sin_registro") return Number.POSITIVE_INFINITY;
  return -e.diasParaVencer;
}

/** 87 -> "12 semanas"; 9 -> "9 días". */
export function formatearAntiguedad(dias: number): string {
  if (dias === 0) return "hoy";
  if (dias < 14) return dias === 1 ? "1 día" : `${dias} días`;
  const semanas = Math.floor(dias / 7);
  return `${semanas} semanas`;
}

/** FTP a partir de la potencia media de 20 minutos. */
export function calcularFtp(potencia20: number): number {
  return Math.round(potencia20 * 0.95);
}

/** Ritmo medio por km de un 5 km (segundos). */
export function ritmo5k(tiempo: number): number {
  return Math.round(tiempo / 5);
}

const fechaValida = (fecha: string) => {
  try {
    partesFecha(fecha);
    return true;
  } catch {
    return false;
  }
};

type TestGuardado = {
  tipo: string;
  tiempo_400: number | null;
  tiempo_200: number | null;
  potencia_20: number | null;
  tiempo_5k: number | null;
  resultado: number | null;
  /** Solo FTP: 20min, rampa o manual (análisis por cuadrantes); vacío en los de 20 min registrados a mano. */
  protocolo_ftp?: string | null;
};

/** Resultado de un test para mostrar: "CSS 1:45 /100 m", "FTP 238 W", "22:30 · 4:30 /km". */
export function resumenTest(t: TestGuardado): string | null {
  if (t.resultado === null) return null;
  if (t.tipo === "css" && t.tiempo_400 && t.tiempo_200) {
    return `CSS ${formatearRitmo(t.resultado)} /100 m (400 m ${formatearRitmo(t.tiempo_400)} · 200 m ${formatearRitmo(t.tiempo_200)})`;
  }
  if (t.tipo === "ftp" && t.potencia_20) return `FTP ${Math.round(t.resultado)} W (20 min a ${t.potencia_20} W)`;
  if (t.tipo === "ftp" && t.protocolo_ftp === "rampa") return `FTP ${Math.round(t.resultado)} W (rampa)`;
  if (t.tipo === "ftp" && t.protocolo_ftp === "manual") return `FTP ${Math.round(t.resultado)} W (manual)`;
  if (t.tipo === "5k" && t.tiempo_5k) return `${formatearTiempo(t.tiempo_5k)} · ${formatearRitmo(t.resultado)} /km`;
  return null;
}

export type DatosTest = {
  tipo: TipoTest;
  fecha: FechaISO;
  tiempo_400: number | null;
  tiempo_200: number | null;
  potencia_20: number | null;
  tiempo_5k: number | null;
  resultado: number | null;
  notas: string | null;
};

export type ResultadoTest = { ok: true; datos: DatosTest } | { ok: false; errores: Record<string, string> };

/** Valida el formulario de un test y calcula su resultado. */
export function validarTest(valores: Record<string, string>, hoy: FechaISO): ResultadoTest {
  const errores: Record<string, string> = {};
  const tipo = valores.tipo ?? "";
  if (!esTipoTest(tipo)) return { ok: false, errores: { tipo: "Elige el tipo de test." } };

  const fecha = (valores.fecha ?? "").trim();
  if (!fecha || !fechaValida(fecha)) errores.fecha = "Indica una fecha válida.";
  else if (fecha > hoy) errores.fecha = "La fecha no puede ser futura.";

  const notas = (valores.notas ?? "").trim();
  if (notas.length > 4000) errores.notas = "Máximo 4000 caracteres.";

  const datos: DatosTest = {
    tipo,
    fecha,
    tiempo_400: null,
    tiempo_200: null,
    potencia_20: null,
    tiempo_5k: null,
    resultado: null,
    notas: notas || null,
  };

  if (tipo === "css") {
    const t400 = leerRitmo(valores.tiempo_400 ?? "");
    const t200 = leerRitmo(valores.tiempo_200 ?? "");
    if (t400 === null) errores.tiempo_400 = "Escribe minutos:segundos, por ejemplo 6:40.";
    if (t200 === null) errores.tiempo_200 = "Escribe minutos:segundos, por ejemplo 3:10.";
    if (t400 !== null && t200 !== null) {
      const r = validarTestCss(t400, t200);
      if (!r.ok) errores.tiempo_400 = r.error;
      else Object.assign(datos, { tiempo_400: t400, tiempo_200: t200, resultado: r.css });
    }
  } else if (tipo === "ftp") {
    const texto = (valores.potencia_20 ?? "").trim();
    const p = /^\d{2,3}$/.test(texto) ? Number(texto) : null;
    if (p === null) errores.potencia_20 = "Escribe la potencia en vatios, por ejemplo 250.";
    else {
      const ftp = calcularFtp(p);
      if (ftp < MEDIDAS.ftp.minimo || ftp > MEDIDAS.ftp.maximo) {
        errores.potencia_20 = `El FTP resultante (${ftp} W) está fuera de lo razonable (${MEDIDAS.ftp.minimo} a ${MEDIDAS.ftp.maximo} W).`;
      } else Object.assign(datos, { potencia_20: p, resultado: ftp });
    }
  } else if (tipo === "5k") {
    const t = leerTiempo(valores.tiempo_5k ?? "");
    if (t === null) errores.tiempo_5k = "Escribe minutos:segundos, por ejemplo 22:30.";
    else if (t < 720 || t > 3600) errores.tiempo_5k = "El tiempo debe estar entre 12:00 y 1:00:00.";
    else Object.assign(datos, { tiempo_5k: t, resultado: ritmo5k(t) });
  } else if (!notas) {
    errores.notas = "Escribe tus anotaciones.";
  }

  if (Object.keys(errores).length) return { ok: false, errores };
  return { ok: true, datos };
}
