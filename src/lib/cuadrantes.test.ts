import { describe, expect, it } from "vitest";
import { Encoder, Profile } from "@garmin/fitsdk";
import {
  aepf,
  analizarCuadrantes,
  cadenciaMedia,
  cpv,
  cuadranteDe,
  avisoComparacion,
  detectarRampa,
  formatearDuracion,
  leerDuracion,
  referenciaPorFecha,
  detectarTramo,
  esfuerzo5Previo,
  faltantes,
  ftpSugerido,
  mejorVentana,
  porSegundo,
  type Segundo,
} from "./cuadrantes";
import { leerFit } from "./fit";
import { bytesDeFit } from "./archivo-fit";
import { crc32, deflateRawSync, gzipSync } from "node:zlib";

const serie = (valores: [number | null, number | null][]): Segundo[] => valores.map(([potencia, cadencia]) => ({ potencia, cadencia }));
const repetir = (n: number, p: number | null, c: number | null) => Array.from({ length: n }, () => [p, c] as [number | null, number | null]);

describe("fórmulas", () => {
  it("250 W, 90 rpm y biela de 172.5 mm dan ≈ 153.8 N y 1.626 m/s", () => {
    expect(aepf(250, 90, 0.1725)).toBeCloseTo(153.8, 1);
    expect(cpv(90, 0.1725)).toBeCloseTo(1.626, 3);
  });

  it("cuadrantes respecto al cruce", () => {
    const cruce = { aepf: 150, cpv: 1.6 };
    expect(cuadranteDe(200, 2, cruce)).toBe("q1");
    expect(cuadranteDe(200, 1, cruce)).toBe("q2");
    expect(cuadranteDe(100, 1, cruce)).toBe("q3");
    expect(cuadranteDe(100, 2, cruce)).toBe("q4");
  });
});

describe("serie por segundo", () => {
  it("rellena huecos cortos y deja vacías las pausas", () => {
    const s = porSegundo([
      { t: 0, potencia: 100, cadencia: 80 },
      { t: 3, potencia: 200, cadencia: 90 },
      { t: 20, potencia: 150, cadencia: 85 },
    ]);
    expect(s).toHaveLength(21);
    expect(s[2].potencia).toBe(100); // hueco de 3 s: valor anterior
    expect(s[3].potencia).toBe(200);
    expect(s[4].potencia).toBeNull(); // hueco de 17 s: pausa
    expect(s[20].potencia).toBe(150);
  });

  it("avisa qué falta", () => {
    expect(faltantes(serie(repetir(600, 200, null)))).toEqual(["cadencia"]);
    expect(faltantes(serie(repetir(600, null, 90)))).toEqual(["potencia"]);
    expect(faltantes(serie(repetir(600, 200, 90)))).toEqual([]);
  });
});

describe("protocolos", () => {
  // 10 min suaves, 20 min a 250 W, 5 min suaves.
  const test20 = serie([...repetir(600, 150, 85), ...repetir(1200, 250, 92), ...repetir(300, 100, 80)]);

  it("20 min: detecta el tramo y el FTP es el 95 %", () => {
    const t = detectarTramo(test20, "20min")!;
    expect(t).toEqual({ inicio: 600, fin: 1800, media: 250 });
    expect(ftpSugerido("20min", t.media)).toBe(238);
    expect(cadenciaMedia(test20, t.inicio, t.fin)).toBe(92);
  });

  it("rampa: mejor minuto y FTP al 75 %", () => {
    const rampa = serie([...repetir(60, 150, 85), ...repetir(60, 300, 90), ...repetir(60, 400, 95), ...repetir(30, 0, 0)]);
    const t = detectarTramo(rampa, "rampa")!;
    expect(t.media).toBe(400);
    expect(ftpSugerido("rampa", t.media)).toBe(300);
  });

  it("esfuerzo de 5 min previo: se sugiere si supera en 5 % la media de los 20 min", () => {
    const con = serie([...repetir(300, 300, 95), ...repetir(300, 120, 80), ...repetir(1200, 250, 92)]);
    expect(esfuerzo5Previo(con, 600, 250)).toEqual({ media: 300, sugerido: true });
    expect(esfuerzo5Previo(test20, 600, 250)!.sugerido).toBe(false);
  });

  it("no hay ventana si el archivo es más corto", () => {
    expect(mejorVentana(serie(repetir(100, 200, 90)), 1200)).toBeNull();
  });
});

describe("análisis", () => {
  it("cruce, % por cuadrante y excluye ceros y vacíos", () => {
    const s = serie([
      ...repetir(60, 400, 100), // QI
      ...repetir(20, 400, 60), // QII
      ...repetir(10, 100, 60), // QIII
      ...repetir(10, 150, 110), // QIV
      ...repetir(50, 0, 0), // excluidos
      ...repetir(5, null, 90), // excluidos
    ]);
    const r = analizarCuadrantes(s, { inicio: 0, fin: s.length, ftp: 250, cadenciaUmbral: 90, bielaMm: 172.5 });
    expect(r.cruce.aepf).toBeCloseTo(153.8, 1);
    expect(r.cruce.cpv).toBeCloseTo(1.626, 3);
    expect(r.segundosPedaleando).toBe(100);
    expect(r.porcentajes).toEqual({ q1: 60, q2: 20, q3: 10, q4: 10 });
  });

  it("errores claros", () => {
    const s = serie(repetir(10, 200, 90));
    expect(() => analizarCuadrantes(s, { inicio: 0, fin: 10, ftp: 250, cadenciaUmbral: 90, bielaMm: 0 })).toThrow("largo de biela");
    expect(() => analizarCuadrantes(serie(repetir(10, 0, 0)), { inicio: 0, fin: 10, ftp: 250, cadenciaUmbral: 90, bielaMm: 172.5 })).toThrow(
      "potencia y cadencia",
    );
  });
});

describe("archivo .fit", () => {
  it("lee potencia y cadencia de un .fit", () => {
    const e = new Encoder();
    const inicio = new Date("2026-12-10T12:00:00Z");
    // Los tipos del SDK no listan los campos de cada mensaje.
    const mesg = (o: object) => o as never;
    e.onMesg(Profile.MesgNum.FILE_ID, mesg({ manufacturer: "development", product: 1, timeCreated: inicio, type: "activity" }));
    for (let i = 0; i < 5; i++) {
      e.onMesg(Profile.MesgNum.RECORD, mesg({ timestamp: new Date(inicio.getTime() + i * 1000), power: 200 + i, cadence: 90 }));
    }
    const bytes = e.close();
    const a = leerFit(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
    expect(a.muestras).toHaveLength(5);
    expect(a.muestras[4]).toEqual({ t: 4, potencia: 204, cadencia: 90 });
    expect(a.inicio.toISOString()).toBe(inicio.toISOString());
  });

  it("rechaza lo que no es .fit", () => {
    expect(() => leerFit(new TextEncoder().encode("hola, no soy un fit").buffer as ArrayBuffer)).toThrow(".fit");
  });
});

describe("rampa, comparación y referencias", () => {
  it("la rampa empieza donde la potencia deja de subir", () => {
    // 10 min de calentamiento plano a 120 W, rampa de 6 escalones de 1 min (+30 W) y vuelta a la calma.
    const escalones = [150, 180, 210, 240, 270, 300].flatMap((p) => repetir(60, p, 90));
    const s = serie([...repetir(600, 120, 85), ...escalones, ...repetir(300, 90, 75)]);
    expect(detectarRampa(s)).toEqual({ inicio: 600, fin: 960, media: 300 });
  });

  it("avisa al comparar protocolos distintos o una rampa", () => {
    expect(avisoComparacion({ tipo: "test", protocolo: "20min" }, { tipo: "test", protocolo: "rampa" })).toMatch("protocolos distintos");
    expect(avisoComparacion({ tipo: "carrera", protocolo: null }, { tipo: "test", protocolo: "rampa" })).toMatch("rampa");
    expect(avisoComparacion({ tipo: "test", protocolo: "20min" }, { tipo: "test", protocolo: "20min" })).toBeNull();
    expect(avisoComparacion({ tipo: "carrera", protocolo: null }, { tipo: "entrenamiento", protocolo: null })).toBeNull();
  });

  it("referencia: el test más reciente hasta la fecha", () => {
    const tests = [{ fecha: "2026-10-01" }, { fecha: "2026-12-01" }, { fecha: "2026-11-01" }];
    expect(referenciaPorFecha(tests, "2026-11-20")).toEqual({ fecha: "2026-11-01" });
    expect(referenciaPorFecha(tests, "2026-09-01")).toBeNull();
  });

  it("duraciones", () => {
    expect(formatearDuracion(3725)).toBe("1:02:05");
    expect(formatearDuracion(605)).toBe("10:05");
    expect(leerDuracion("1:02:05")).toBe(3725);
    expect(leerDuracion("10:05")).toBe(605);
    expect(leerDuracion("abc")).toBeNull();
  });
});

/** .zip mínimo (como el de Garmin Connect): archivos guardados (0) o comprimidos (8). */
function crearZip(archivos: [string, Uint8Array][], metodo: 0 | 8): Uint8Array {
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let desplazamiento = 0;
  for (const [nombre, datos] of archivos) {
    const n = new TextEncoder().encode(nombre);
    const c = metodo === 8 ? new Uint8Array(deflateRawSync(datos)) : datos;
    const crc = crc32(datos);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(8, metodo, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, c.length, true);
    local.setUint32(22, datos.length, true);
    local.setUint16(26, n.length, true);
    const dir = new DataView(new ArrayBuffer(46));
    dir.setUint32(0, 0x02014b50, true);
    dir.setUint16(10, metodo, true);
    dir.setUint32(16, crc, true);
    dir.setUint32(20, c.length, true);
    dir.setUint32(24, datos.length, true);
    dir.setUint16(28, n.length, true);
    dir.setUint32(42, desplazamiento, true);
    partes.push(new Uint8Array(local.buffer), n, c);
    central.push(new Uint8Array(dir.buffer), n);
    desplazamiento += 30 + n.length + c.length;
  }
  const tamCentral = central.reduce((a, p) => a + p.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, archivos.length, true);
  fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, tamCentral, true);
  fin.setUint32(16, desplazamiento, true);
  const todo = [...partes, ...central, new Uint8Array(fin.buffer)];
  const r = new Uint8Array(todo.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of todo) {
    r.set(p, o);
    o += p.length;
  }
  return r;
}
const texto = (t: string) => new TextEncoder().encode(t);

describe("archivos comprimidos", () => {
  const fitDePrueba = () => {
    const e = new Encoder();
    const inicio = new Date("2026-12-10T12:00:00Z");
    const mesg = (o: object) => o as never;
    e.onMesg(Profile.MesgNum.FILE_ID, mesg({ manufacturer: "development", product: 1, timeCreated: inicio, type: "activity" }));
    for (let i = 0; i < 3; i++) e.onMesg(Profile.MesgNum.RECORD, mesg({ timestamp: new Date(inicio.getTime() + i * 1000), power: 210, cadence: 88 }));
    return e.close();
  };

  it("lee un .fit.gz", async () => {
    const gz = new Uint8Array(gzipSync(fitDePrueba()));
    const a = leerFit(await bytesDeFit(new Blob([gz as BlobPart])));
    expect(a.muestras).toHaveLength(3);
  });

  it("lee el .fit de un .zip (comprimido o guardado sin comprimir)", async () => {
    for (const metodo of [0, 8] as const) {
      const zip = crearZip([["leeme.txt", texto("hola")], ["actividad_123.fit", fitDePrueba()]], metodo);
      const a = leerFit(await bytesDeFit(new Blob([zip as BlobPart])));
      expect(a.muestras[2]).toEqual({ t: 2, potencia: 210, cadencia: 88 });
    }
  });

  it("avisa si el .zip no trae un .fit", async () => {
    const zip = crearZip([["leeme.txt", texto("hola")]], 8);
    await expect(bytesDeFit(new Blob([zip as BlobPart]))).rejects.toThrow("ningún archivo .fit");
  });
});
