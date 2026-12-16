/** Cómo grabar el video de trote para que el análisis sea confiable. */
export function GuiaGrabacionTrote() {
  return (
    <div className="grid gap-4 text-sm sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <h3 className="font-medium">Vista lateral</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>
            <strong>En cinta (recomendado):</strong> cámara quieta en trípode, a la altura de la rodilla, a unos 3 m y
            perpendicular a la cinta. 30 segundos a ritmo de trabajo.
          </li>
          <li>
            <strong>En la calle:</strong> cámara quieta (sin seguir al atleta), perpendicular al recorrido, a unos 5 m. Que
            pase varias veces: en cada pasada solo se ven 3 o 4 pasos.
          </li>
          <li>Que se vea el cuerpo completo y los pies con el piso. Ropa ajustada y buena luz.</li>
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="font-medium">Vista frontal</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>Cámara centrada de frente al atleta (o de espalda), a la altura de la pelvis.</li>
          <li>En cinta, a unos 2–3 m. En la calle, que corra directo hacia la cámara.</li>
          <li>Que se vean las dos caderas y los dos pies todo el tiempo.</li>
        </ul>
        <h3 className="mt-2 font-medium">El celular</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>
            Graba en <strong>cámara lenta (120 o 240 cuadros por segundo)</strong>: el pie está en el piso apenas 0,2–0,3 s.
            Mínimo 60 cuadros por segundo.
          </li>
          <li>Horizontal. iPhone: Ajustes → Cámara → Formatos → «Más compatible».</li>
        </ul>
      </div>
    </div>
  );
}
