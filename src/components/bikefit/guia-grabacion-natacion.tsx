/** Cómo grabar el video de crol para marcarlo bien. */
export function GuiaGrabacionNatacion() {
  return (
    <div className="grid gap-4 text-sm sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <h3 className="font-medium">Vista lateral (desde el borde)</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>Cámara quieta en el borde, perpendicular al carril, apuntando un poco hacia abajo.</li>
          <li>Que se vea el brazo del lado de la cámara completo, sobre todo el final del empuje.</li>
          <li>Mejor sin sol directo ni reflejos en el agua; graba varios ciclos seguidos.</li>
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="font-medium">Vista frontal</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>Desde la pared de llegada, centrada con el carril, o desde arriba (cenital).</li>
          <li>Que se vean los dos hombros en el momento en que la mano entra al agua.</li>
        </ul>
        <h3 className="mt-2 font-medium">El celular</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>
            Si puedes, en <strong>cámara lenta (120 o 240 cuadros por segundo)</strong>: así encuentras el cuadro exacto de la
            entrada y la salida de la mano.
          </li>
          <li>iPhone: Ajustes → Cámara → Formatos → «Más compatible».</li>
        </ul>
      </div>
    </div>
  );
}
