import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Marcador temporal para las secciones que aún no se han construido. */
export function SeccionPendiente({
  titulo,
  paso,
  descripcion,
}: {
  /** Sin título cuando la página ya lo muestra en otro lugar. */
  titulo?: string;
  paso: number;
  descripcion: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      {titulo && <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>}
      <Card>
        <CardHeader>
          <CardTitle>En construcción</CardTitle>
          <CardDescription>Esta sección se construye en el paso {paso} del plan.</CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground">{descripcion}</CardContent>
      </Card>
    </div>
  );
}
