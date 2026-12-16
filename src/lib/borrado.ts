/**
 * Confirmación para borrar un atleta: hay que escribir su nombre.
 * Se ignoran mayúsculas y espacios de más, no las tildes ni las letras.
 */
export function nombreCoincide(escrito: string, nombre: string): boolean {
  const normalizar = (t: string) => t.trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
  const esperado = normalizar(nombre);
  return esperado.length > 0 && normalizar(escrito) === esperado;
}
