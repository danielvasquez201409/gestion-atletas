/**
 * Saca los bytes del .fit de lo que se abra: el .fit tal cual, comprimido con gzip (.fit.gz,
 * como lo exporta Strava) o dentro de un .zip (como lo exporta Garmin Connect). Se reconoce
 * por el contenido, no por el nombre. Todo en el navegador.
 */

async function descomprimir(datos: Uint8Array, formato: "gzip" | "deflate-raw"): Promise<ArrayBuffer> {
  const flujo = new Blob([datos as BlobPart]).stream().pipeThrough(new DecompressionStream(formato));
  return new Response(flujo).arrayBuffer();
}

const esGzip = (b: Uint8Array) => b.length > 2 && b[0] === 0x1f && b[1] === 0x8b;
const esZip = (b: Uint8Array) => b.length > 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;

/** Primer archivo .fit de un .zip, leído desde el directorio central (tamaños fiables). */
async function fitDeZip(b: Uint8Array): Promise<ArrayBuffer> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  // Fin del directorio central: firma 0x06054b50, buscada desde el final.
  let fin = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) {
    if (v.getUint32(i, true) === 0x06054b50) {
      fin = i;
      break;
    }
  }
  if (fin < 0) throw new Error("El .zip está dañado.");
  const entradas = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const decoder = new TextDecoder();
  for (let k = 0; k < entradas; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const metodo = v.getUint16(p + 10, true);
    const comprimido = v.getUint32(p + 20, true);
    const largoNombre = v.getUint16(p + 28, true);
    const largoExtra = v.getUint16(p + 30, true);
    const largoComentario = v.getUint16(p + 32, true);
    const local = v.getUint32(p + 42, true);
    const nombre = decoder.decode(b.subarray(p + 46, p + 46 + largoNombre));
    if (/\.fit$/i.test(nombre)) {
      const inicioDatos = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const datos = b.subarray(inicioDatos, inicioDatos + comprimido);
      if (metodo === 0) return datos.slice().buffer;
      if (metodo === 8) return descomprimir(datos, "deflate-raw");
      throw new Error("El .zip usa una compresión que no se puede leer.");
    }
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  throw new Error("El .zip no contiene ningún archivo .fit.");
}

/** Bytes del .fit, descomprimiendo si hace falta. */
export async function bytesDeFit(archivo: Blob): Promise<ArrayBuffer> {
  const b = new Uint8Array(await archivo.arrayBuffer());
  if (esGzip(b)) return descomprimir(b, "gzip");
  if (esZip(b)) return fitDeZip(b);
  return b.buffer;
}
