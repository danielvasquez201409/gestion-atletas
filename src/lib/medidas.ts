/**
 * Medidas del atleta (peso, estatura y umbrales) con historial.
 * En la base de datos todas son un número en medida_atleta.valor; aquí se define
 * cómo se escriben, cómo se muestran y qué rangos son razonables.
 */

export const TIPOS_MEDIDA = [
  "peso",
  "estatura",
  "ftp",
  "ritmo_umbral_carrera",
  "ritmo_umbral_natacion",
  "fc_max",
  "fc_umbral",
] as const;

export type TipoMedida = (typeof TIPOS_MEDIDA)[number];

type Definicion = {
  etiqueta: string;
  /** "ritmo": se escribe m:ss y se guarda en segundos. "numero": número con hasta 1 decimal. */
  formato: "numero" | "ritmo";
  unidad: string;
  ejemplo: string;
  minimo: number;
  maximo: number;
  /** Grupo para mostrar en la ficha. */
  grupo: "cuerpo" | "umbral";
};

export const MEDIDAS: Record<TipoMedida, Definicion> = {
  peso: { etiqueta: "Peso", formato: "numero", unidad: "kg", ejemplo: "68,5", minimo: 25, maximo: 250, grupo: "cuerpo" },
  estatura: { etiqueta: "Estatura", formato: "numero", unidad: "cm", ejemplo: "175", minimo: 100, maximo: 230, grupo: "cuerpo" },
  ftp: { etiqueta: "Potencia umbral (FTP)", formato: "numero", unidad: "W", ejemplo: "250", minimo: 50, maximo: 600, grupo: "umbral" },
  ritmo_umbral_carrera: {
    etiqueta: "Ritmo umbral carrera",
    formato: "ritmo",
    unidad: "/km",
    ejemplo: "4:35",
    minimo: 150, // 2:30 /km
    maximo: 900, // 15:00 /km
    grupo: "umbral",
  },
  ritmo_umbral_natacion: {
    etiqueta: "Ritmo umbral natación",
    formato: "ritmo",
    unidad: "/100 m",
    ejemplo: "1:45",
    minimo: 50, // 0:50 /100 m
    maximo: 300, // 5:00 /100 m
    grupo: "umbral",
  },
  fc_max: { etiqueta: "FC máxima", formato: "numero", unidad: "ppm", ejemplo: "188", minimo: 100, maximo: 230, grupo: "umbral" },
  fc_umbral: { etiqueta: "FC umbral", formato: "numero", unidad: "ppm", ejemplo: "170", minimo: 80, maximo: 220, grupo: "umbral" },
};

/** 275 -> "4:35" */
export function formatearRitmo(segundos: number): string {
  const total = Math.round(segundos);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** "4:35" -> 275. Devuelve null si no tiene el formato m:ss. */
export function leerRitmo(texto: string): number | null {
  const m = /^(\d{1,2}):([0-5]\d)$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** Valor guardado -> texto para mostrar, con unidad. */
export function formatearMedida(tipo: TipoMedida, valor: number): string {
  const d = MEDIDAS[tipo];
  if (d.formato === "ritmo") return `${formatearRitmo(valor)} ${d.unidad}`;
  const numero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(valor);
  return `${numero} ${d.unidad}`;
}

/** Valor guardado -> texto para un campo de formulario (sin unidad). */
export function valorParaCampo(tipo: TipoMedida, valor: number): string {
  return MEDIDAS[tipo].formato === "ritmo" ? formatearRitmo(valor) : String(valor).replace(".", ",");
}

export type ResultadoMedida = { ok: true; valor: number } | { ok: false; error: string };

/** Texto escrito por el usuario -> valor a guardar, validando formato y rango. */
export function leerMedida(tipo: TipoMedida, texto: string): ResultadoMedida {
  const d = MEDIDAS[tipo];
  const limpio = texto.trim();
  let valor: number | null;

  if (d.formato === "ritmo") {
    valor = leerRitmo(limpio);
    if (valor === null) return { ok: false, error: `${d.etiqueta}: escribe minutos:segundos, por ejemplo ${d.ejemplo}.` };
  } else {
    valor = /^\d{1,3}([.,]\d)?$/.test(limpio) ? Number(limpio.replace(",", ".")) : null;
    if (valor === null) return { ok: false, error: `${d.etiqueta}: escribe un número, por ejemplo ${d.ejemplo}.` };
  }

  if (valor < d.minimo || valor > d.maximo) {
    const rango =
      d.formato === "ritmo"
        ? `${formatearRitmo(d.minimo)} y ${formatearRitmo(d.maximo)} ${d.unidad}`
        : `${d.minimo} y ${d.maximo} ${d.unidad}`;
    return { ok: false, error: `${d.etiqueta}: debe estar entre ${rango}.` };
  }
  return { ok: true, valor };
}
