"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, ErrorFormulario, Selector } from "@/components/formulario/campos";
import { cn } from "@/lib/utils";
import { DISTANCIAS_SUGERIDAS, TIPOS_CARRERA, segmentosDeTipo } from "@/lib/opciones";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/validacion/formulario";

type Props = {
  accion: (previo: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  atletas: { id: string; nombre: string; estado: string }[];
  /** Valores iniciales de los campos, ya en el formato del formulario (tiempos como 5:12:33). */
  inicial?: Record<string, string>;
  editando: boolean;
  urlCancelar: string;
};

const AYUDA_TIEMPO = "h:mm:ss, o mm:ss si es menos de una hora";

export function FormularioCarrera({ accion, atletas, inicial = {}, editando, urlCancelar }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL);
  const v = (campo: string) => estado.valores?.[campo] ?? inicial[campo] ?? "";
  const e = (campo: string) => estado.errores?.[campo];
  const invalido = (campo: string) => (e(campo) ? true : undefined);

  const [tipo, setTipo] = useState(v("tipo"));
  const segmentos = segmentosDeTipo(tipo);

  // Inactivos al final, y solo si ya estaban elegidos (al editar una carrera antigua).
  const atletasVisibles = atletas.filter((a) => a.estado !== "inactivo" || a.id === v("atleta_id"));

  return (
    <form action={enviar} key={JSON.stringify(estado.valores ?? {})} className="flex flex-col gap-5" noValidate>
      <ErrorFormulario mensaje={estado.error} />
      {estado.errores && !estado.error && <ErrorFormulario mensaje="Revisa los campos marcados en rojo." />}

      <Card>
        <CardHeader>
          <CardTitle>Carrera</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Atleta *" htmlFor="atleta_id" error={e("atleta_id")} className="sm:col-span-2">
            <Selector
              id="atleta_id"
              name="atleta_id"
              vacio="Elige un atleta"
              opciones={atletasVisibles.map((a) => ({
                valor: a.id,
                etiqueta: a.estado === "inactivo" ? `${a.nombre} (inactivo)` : a.nombre,
              }))}
              defaultValue={v("atleta_id")}
              aria-invalid={invalido("atleta_id")}
            />
          </Campo>
          <Campo etiqueta="Nombre de la carrera *" htmlFor="nombre" error={e("nombre")} className="sm:col-span-2">
            <Input
              id="nombre"
              name="nombre"
              placeholder="Ej.: Ironman 70.3 Cartagena"
              defaultValue={v("nombre")}
              aria-invalid={invalido("nombre")}
              autoComplete="off"
            />
          </Campo>
          <Campo etiqueta="Fecha *" htmlFor="fecha" error={e("fecha")}>
            <Input id="fecha" name="fecha" type="date" defaultValue={v("fecha")} aria-invalid={invalido("fecha")} />
          </Campo>
          <Campo etiqueta="Lugar" htmlFor="lugar" error={e("lugar")}>
            <Input id="lugar" name="lugar" placeholder="Ej.: Cartagena" defaultValue={v("lugar")} />
          </Campo>
          <Campo etiqueta="Tipo" htmlFor="tipo" error={e("tipo")}>
            <Selector
              id="tipo"
              name="tipo"
              opciones={TIPOS_CARRERA}
              vacio="Sin indicar"
              value={tipo}
              onChange={(ev) => setTipo(ev.target.value)}
            />
          </Campo>
          <Campo etiqueta="Distancia" htmlFor="distancia" error={e("distancia")} ayuda="Elige una o escribe otra.">
            <Input id="distancia" name="distancia" list="distancias" defaultValue={v("distancia")} autoComplete="off" />
            <datalist id="distancias">
              {DISTANCIAS_SUGERIDAS.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
          </Campo>
          <Campo etiqueta="Objetivo para esta carrera" htmlFor="objetivo_previo" error={e("objetivo_previo")} className="sm:col-span-2">
            <Input
              id="objetivo_previo"
              name="objetivo_previo"
              placeholder="Ej.: Bajar de 5 horas"
              defaultValue={v("objetivo_previo")}
            />
          </Campo>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Resultado</CardTitle>
          <CardDescription>
            Déjalo vacío mientras la carrera esté planeada. Al escribir el tiempo oficial, la carrera queda completada.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <Campo etiqueta="Tiempo oficial" htmlFor="resultado" error={e("resultado")} ayuda={AYUDA_TIEMPO}>
            <Input
              id="resultado"
              name="resultado"
              placeholder="Ej.: 5:12:33"
              defaultValue={v("resultado")}
              aria-invalid={invalido("resultado")}
            />
          </Campo>
          <Campo etiqueta="Posición en categoría" htmlFor="posicion_categoria" error={e("posicion_categoria")}>
            <Input
              id="posicion_categoria"
              name="posicion_categoria"
              inputMode="numeric"
              defaultValue={v("posicion_categoria")}
              aria-invalid={invalido("posicion_categoria")}
            />
          </Campo>
          <Campo etiqueta="Posición general" htmlFor="posicion_general" error={e("posicion_general")}>
            <Input
              id="posicion_general"
              name="posicion_general"
              inputMode="numeric"
              defaultValue={v("posicion_general")}
              aria-invalid={invalido("posicion_general")}
            />
          </Campo>

          {segmentos.length > 0 && (
            <fieldset
              className={cn("grid gap-4 border-t pt-4 sm:col-span-3", segmentos.length > 3 ? "sm:grid-cols-5" : "sm:grid-cols-3")}
            >
              <legend className="mb-2 text-sm font-medium">Tiempos por segmento</legend>
              {segmentos.map((s) => {
                const campo = `segmento_${s.valor}`;
                return (
                  <Campo key={s.valor} etiqueta={s.etiqueta} htmlFor={campo} error={e(campo)}>
                    <Input id={campo} name={campo} defaultValue={v(campo)} aria-invalid={invalido(campo)} />
                  </Campo>
                );
              })}
            </fieldset>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Condiciones y notas</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Clima" htmlFor="clima" error={e("clima")}>
            <Input id="clima" name="clima" placeholder="Ej.: Calor, 32 °C, viento" defaultValue={v("clima")} />
          </Campo>
          <Campo etiqueta="Terreno" htmlFor="terreno" error={e("terreno")}>
            <Input id="terreno" name="terreno" placeholder="Ej.: Plano, mar abierto" defaultValue={v("terreno")} />
          </Campo>
          <Campo etiqueta="Nutrición" htmlFor="nutricion" error={e("nutricion")} className="sm:col-span-2">
            <Textarea
              id="nutricion"
              name="nutricion"
              rows={3}
              placeholder="Qué comió y bebió antes y durante la carrera"
              defaultValue={v("nutricion")}
            />
          </Campo>
          <Campo etiqueta="Notas" htmlFor="notas" error={e("notas")} className="sm:col-span-2">
            <Textarea id="notas" name="notas" rows={4} defaultValue={v("notas")} />
          </Campo>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={urlCancelar} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          Cancelar
        </Link>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? "Guardando…" : editando ? "Guardar cambios" : "Crear carrera"}
        </Button>
      </div>
    </form>
  );
}
