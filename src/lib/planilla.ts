/**
 * Conexión de la "Planilla de seguimiento" (Google Sheets) con el control semanal.
 * La app genera el script de Google con la dirección de Supabase, la clave pública
 * (publishable) y una clave secreta propia de la planilla, que solo se muestra una vez.
 */

/** Motivos que devuelve public.planilla_marcar, y el texto que se deja como nota en la casilla. */
export const MOTIVOS_PLANILLA: Record<string, string> = {
  clave: "La clave de la planilla no sirve. Genera un script nuevo en la app (Semana → Conectar planilla).",
  campo: "Esta columna no es de retro ni de plan.",
  valor: "No entendí la fecha. Escribe el día del mes (por ejemplo 16).",
  sin_atleta: "No encontré este atleta en la app. Revisa que el nombre se parezca al de la app.",
  varios_atletas: "Hay varios atletas en la app con un nombre parecido. Escribe el nombre más completo.",
  sin_semana: "Esa semana no está en el control semanal de la app (el atleta no estaba activo).",
};

/** Texto completo del script de Google (Apps Script) para pegar en la planilla. */
export function scriptPlanilla(datos: { url: string; claveSupabase: string; clave: string; hoja?: string }): string {
  const ajustes = JSON.stringify(
    {
      url: datos.url.replace(/\/+$/, ""),
      claveSupabase: datos.claveSupabase,
      clave: datos.clave,
      hoja: datos.hoja ?? "seguimiento",
      columnaNombre: 2,
      motivos: MOTIVOS_PLANILLA,
    },
    null,
    2,
  );
  return `// AnfibioX · Planilla de seguimiento → control semanal de la app.
// Al escribir en una casilla de "retro" se marca la semana como analizada; en "plan", como planeada.
// Al borrar la casilla, se desmarca. Si algo no se pudo marcar, la casilla queda con una nota.
// Generado por la app. La clave de abajo es secreta: no compartas este script.

const ANFIBIOX = ${ajustes};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu("AnfibioX")
    .addItem("Activar la conexión con la app", "activarConexion")
    .addItem("Enviar la columna seleccionada", "enviarColumna")
    .addToUi();
}

/** Crea el activador que avisa a la app en cada cambio (se hace una sola vez). */
function activarConexion() {
  const libro = SpreadsheetApp.getActive();
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === "alEditar")
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("alEditar").forSpreadsheet(libro).onEdit().create();
  SpreadsheetApp.getUi().alert("Listo: los cambios en retro y plan de la hoja \\"" + ANFIBIOX.hoja + "\\" llegarán a la app.");
}

/** Activador: se ejecuta en cada cambio de la planilla. */
function alEditar(e) {
  const rango = e.range;
  const hoja = rango.getSheet();
  if (hoja.getName() !== ANFIBIOX.hoja) return;
  const unaCasilla = rango.getNumRows() === 1 && rango.getNumColumns() === 1;
  for (let f = 1; f <= rango.getNumRows(); f++) {
    for (let c = 1; c <= rango.getNumColumns(); c++) {
      const casilla = rango.getCell(f, c);
      const valor = textoDe(casilla.getValue());
      if (valor === "" && !unaCasilla) continue; // al borrar varias casillas no se sabe qué fecha tenían
      const anterior = unaCasilla && e.oldValue !== undefined ? textoDe(e.oldValue) : "";
      enviar(hoja, casilla, valor, anterior);
    }
  }
}

/** Envía a la app todas las casillas de la columna seleccionada (útil para la primera vez). */
function enviarColumna() {
  const hoja = SpreadsheetApp.getActiveSheet();
  const ui = SpreadsheetApp.getUi();
  if (hoja.getName() !== ANFIBIOX.hoja) {
    ui.alert("Abre la hoja \\"" + ANFIBIOX.hoja + "\\" y selecciona una casilla de la columna.");
    return;
  }
  const columna = hoja.getActiveRange().getColumn();
  if (!campoDe(hoja, columna)) {
    ui.alert("La columna seleccionada no es de retro ni de plan.");
    return;
  }
  let enviadas = 0;
  let conProblema = 0;
  for (let fila = 1; fila <= hoja.getLastRow(); fila++) {
    const casilla = hoja.getRange(fila, columna);
    const valor = textoDe(casilla.getValue());
    if (valor === "" || esEncabezado(valor)) continue;
    const r = enviar(hoja, casilla, valor, "");
    if (r === "ok") enviadas++;
    else if (r) conProblema++;
  }
  ui.alert("Enviadas: " + enviadas + (conProblema ? ". Con problema: " + conProblema + " (revisa las notas)." : "."));
}

function enviar(hoja, casilla, valor, anterior) {
  const campo = campoDe(hoja, casilla.getColumn());
  if (!campo || esEncabezado(valor)) return null;
  const nombre = textoDe(hoja.getRange(casilla.getRow(), ANFIBIOX.columnaNombre).getValue());
  if (nombre === "") return null;
  const marcar = valor !== "";
  let resultado;
  let detalle = "";
  try {
    const respuesta = UrlFetchApp.fetch(ANFIBIOX.url + "/rest/v1/rpc/planilla_marcar", {
      method: "post",
      contentType: "application/json",
      headers: { apikey: ANFIBIOX.claveSupabase },
      payload: JSON.stringify({
        p_clave: ANFIBIOX.clave,
        p_nombre: nombre,
        p_campo: campo,
        p_valor: marcar ? valor : anterior,
        p_marcar: marcar,
      }),
      muteHttpExceptions: true,
    });
    if (respuesta.getResponseCode() === 200) {
      resultado = JSON.parse(respuesta.getContentText());
    } else {
      resultado = "error";
      detalle = "HTTP " + respuesta.getResponseCode() + ": " + respuesta.getContentText().slice(0, 200);
    }
  } catch (err) {
    resultado = "error";
    detalle = String(err && err.message ? err.message : err).slice(0, 200);
  }
  if (resultado === "ok") casilla.clearNote();
  else
    casilla.setNote(
      "AnfibioX: " +
        (ANFIBIOX.motivos[resultado] || "No se pudo conectar con la app. Vuelve a escribir el valor más tarde.") +
        (detalle ? "\\n(" + detalle + ")" : ""),
    );
  return resultado;
}

/** "retro" o "plan" según el encabezado de la columna (busca en las primeras filas). */
function campoDe(hoja, columna) {
  const encabezados = hoja.getRange(1, columna, Math.min(5, hoja.getMaxRows()), 1).getValues();
  for (const [v] of encabezados) {
    const t = textoDe(v).toLowerCase();
    if (t === "retro" || t === "plan") return t;
  }
  return null;
}

function esEncabezado(valor) {
  const t = valor.toLowerCase();
  return t === "retro" || t === "plan";
}

function textoDe(v) {
  if (v instanceof Date) return Utilities.formatDate(v, "America/Bogota", "yyyy-MM-dd");
  return String(v === null || v === undefined ? "" : v).trim();
}
`;
}
