/** Cómo grabar el video para que el análisis sea confiable. */
export function GuiaGrabacion() {
  return (
    <div className="grid gap-4 text-sm sm:grid-cols-2">
      <div className="flex flex-col gap-1.5">
        <h3 className="font-medium">Vista lateral</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>Bici en rodillo, nivelada. El lado de la cadena (o el que quieras medir) hacia la cámara.</li>
          <li>Cámara quieta en trípode, a la altura del eje del pedalier y a unos 3 m, bien perpendicular a la bici.</li>
          <li>Que se vea el cuerpo completo, de la mano al pie, con margen arriba y abajo.</li>
          <li>Buena luz, fondo liso, ropa ajustada y de color distinto al fondo.</li>
          <li>30 segundos pedaleando a ritmo de trabajo, en la posición de carrera (manos en manetas o en el acople).</li>
        </ul>
      </div>
      <div className="flex flex-col gap-1.5">
        <h3 className="font-medium">Vista frontal</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>Cámara de frente al atleta, centrada con la bici, a la altura de las rodillas y a unos 2 m.</li>
          <li>Que se vean caderas, rodillas y tobillos de los dos lados.</li>
          <li>30 segundos pedaleando a ritmo de trabajo.</li>
        </ul>
        <h3 className="mt-2 font-medium">El celular</h3>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-muted-foreground">
          <li>Graba horizontal, a 60 cuadros por segundo si se puede.</li>
          <li>iPhone: Ajustes → Cámara → Formatos → «Más compatible», para que el video abra en el computador.</li>
        </ul>
      </div>
    </div>
  );
}
