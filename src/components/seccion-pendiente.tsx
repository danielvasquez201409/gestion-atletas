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
      {titulo && (
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold tracking-tight">{titulo}</h1>
          <span className="h-1 w-12 rounded-full bg-gradient-to-r from-primary to-natacion" aria-hidden />
        </div>
      )}
      <Card className="border-l-4 border-l-primary">
        <CardHeader>
          <CardTitle>En construcción</CardTitle>
          <CardDescription>Esta sección se construye en el paso {paso} del plan.</CardDescription>
        </CardHeader>
        <CardContent className="text-muted-foreground">{descripcion}</CardContent>
      </Card>
    </div>
  );
}
