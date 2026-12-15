import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Etiqueta, control y mensaje de error de un campo. */
export function Campo({
  etiqueta,
  htmlFor,
  error,
  ayuda,
  className,
  children,
}: {
  etiqueta: string;
  htmlFor: string;
  error?: string;
  ayuda?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={htmlFor}>{etiqueta}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs text-destructive">
          {error}
        </p>
      ) : ayuda ? (
        <p className="text-xs text-muted-foreground">{ayuda}</p>
      ) : null}
    </div>
  );
}

/** Lista desplegable nativa (cómoda en el celular) con el estilo de los demás campos. */
export function Selector({
  opciones,
  vacio,
  className,
  ...props
}: React.ComponentProps<"select"> & {
  opciones: readonly (string | { valor: string; etiqueta: string })[];
  /** Texto de la opción vacía; sin él no hay opción vacía. */
  vacio?: string;
}) {
  return (
    <select
      className={cn(
        "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive md:text-sm dark:bg-input/30",
        className,
      )}
      {...props}
    >
      {vacio !== undefined && <option value="">{vacio}</option>}
      {opciones.map((o) =>
        typeof o === "string" ? (
          <option key={o} value={o}>
            {o}
          </option>
        ) : (
          <option key={o.valor} value={o.valor}>
            {o.etiqueta}
          </option>
        ),
      )}
    </select>
  );
}

/** Aviso de error general de un formulario. */
export function ErrorFormulario({ mensaje }: { mensaje?: string }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {mensaje}
    </p>
  );
}
