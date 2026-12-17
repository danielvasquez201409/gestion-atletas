"use client";

import { Fragment, useActionState } from "react";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, ErrorFormulario, Selector } from "@/components/formulario/campos";
import { DISCIPLINAS, SEXOS } from "@/lib/opciones";
import { GRUPOS_MEDIDA, MEDIDAS } from "@/lib/medidas";
import { TEXTO_AUTORIZACION } from "@/lib/validacion/registro";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/validacion/formulario";

type Props = {
  accion: (previo: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  /** Nombre que escribió el entrenador al crear el enlace (se puede corregir). */
  nombre: string;
};

const PREGUNTAS = [
  {
    campo: "lesiones",
    etiqueta: "¿Tienes o has tenido lesiones?",
    ayuda: "Cuáles, cuándo y si todavía te molestan.",
  },
  {
    campo: "salud",
    etiqueta: "Salud y exámenes médicos",
    ayuda: "Enfermedades, medicamentos y tus últimos exámenes (por ejemplo, electrocardiograma).",
  },
  {
    campo: "disponibilidad",
    etiqueta: "¿Cuándo puedes entrenar?",
    ayuda: "Días y horarios, días de descanso, si tienes rodillo o simulador.",
  },
  { campo: "objetivo", etiqueta: "¿Cuál es tu objetivo?", ayuda: "La carrera o la meta que quieres lograr." },
] as const;

export function FormularioRegistro({ accion, nombre }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL);

  if (estado.ok) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <CircleCheck className="size-12 text-primary" aria-hidden />
          <h1 className="text-xl font-semibold">¡Listo, gracias!</h1>
          <p className="max-w-sm text-sm text-muted-foreground">
            Tu entrenador ya recibió tus datos. Si necesitas corregir algo, escríbele directamente.
          </p>
        </CardContent>
      </Card>
    );
  }

  const v = (campo: string, porDefecto = "") => estado.valores?.[campo] ?? porDefecto;
  const e = (campo: string) => estado.errores?.[campo];
  const invalido = (campo: string) => (e(campo) ? true : undefined);

  return (
    <form action={enviar} key={JSON.stringify(estado.valores ?? {})} className="flex flex-col gap-5" noValidate>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Tus datos de deportista</h1>
        <p className="text-sm text-muted-foreground">
          Llénalo una sola vez. Tu entrenador lo revisa antes de crear tu ficha. Los campos con * son obligatorios.
        </p>
      </div>

      <ErrorFormulario mensaje={estado.error} />
      {estado.errores && !estado.error && <ErrorFormulario mensaje="Revisa los campos marcados en rojo." />}

      <Card>
        <CardHeader>
          <CardTitle>Datos personales</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo *" htmlFor="nombre" error={e("nombre")} className="sm:col-span-2">
            <Input id="nombre" name="nombre" defaultValue={v("nombre", nombre)} aria-invalid={invalido("nombre")} autoComplete="name" />
          </Campo>
          <Campo etiqueta="Celular *" htmlFor="celular" error={e("celular")}>
            <Input id="celular" name="celular" type="tel" inputMode="tel" defaultValue={v("celular")} aria-invalid={invalido("celular")} autoComplete="tel" />
          </Campo>
          <Campo etiqueta="Correo" htmlFor="correo" error={e("correo")}>
            <Input id="correo" name="correo" type="email" inputMode="email" defaultValue={v("correo")} aria-invalid={invalido("correo")} autoComplete="email" />
          </Campo>
          <Campo etiqueta="Fecha de nacimiento *" htmlFor="fecha_nacimiento" error={e("fecha_nacimiento")}>
            <Input id="fecha_nacimiento" name="fecha_nacimiento" type="date" defaultValue={v("fecha_nacimiento")} aria-invalid={invalido("fecha_nacimiento")} autoComplete="bday" />
          </Campo>
          <Campo etiqueta="Sexo" htmlFor="sexo" error={e("sexo")}>
            <Selector id="sexo" name="sexo" opciones={SEXOS} vacio="Elige una opción" defaultValue={v("sexo")} aria-invalid={invalido("sexo")} />
          </Campo>
          <Campo etiqueta="EPS" htmlFor="eps" error={e("eps")}>
            <Input id="eps" name="eps" defaultValue={v("eps")} aria-invalid={invalido("eps")} />
          </Campo>
          <Campo etiqueta="Disciplina principal" htmlFor="disciplina" error={e("disciplina")}>
            <Selector id="disciplina" name="disciplina" opciones={DISCIPLINAS} vacio="Elige una opción" defaultValue={v("disciplina")} aria-invalid={invalido("disciplina")} />
          </Campo>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contacto de emergencia</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre *" htmlFor="emergencia_nombre" error={e("emergencia_nombre")}>
            <Input id="emergencia_nombre" name="emergencia_nombre" defaultValue={v("emergencia_nombre")} aria-invalid={invalido("emergencia_nombre")} />
          </Campo>
          <Campo etiqueta="Teléfono *" htmlFor="emergencia_telefono" error={e("emergencia_telefono")}>
            <Input id="emergencia_telefono" name="emergencia_telefono" type="tel" inputMode="tel" defaultValue={v("emergencia_telefono")} aria-invalid={invalido("emergencia_telefono")} />
          </Campo>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Medidas y umbrales</CardTitle>
          <CardDescription>Solo si los conoces. Si no, déjalos en blanco.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {GRUPOS_MEDIDA.map((grupo) => (
            <Fragment key={grupo.titulo}>
              <p className="col-span-full text-sm font-medium text-muted-foreground">{grupo.titulo}</p>
              {grupo.tipos.map((tipo) => {
                const d = MEDIDAS[tipo];
                const nombreCampo = `medida_${tipo}`;
                return (
                  <Campo key={tipo} etiqueta={`${d.etiqueta} (${d.unidad})`} htmlFor={nombreCampo} error={e(nombreCampo)}>
                    <Input
                      id={nombreCampo}
                      name={nombreCampo}
                      inputMode={d.formato === "ritmo" ? "text" : "decimal"}
                      placeholder={d.ejemplo}
                      defaultValue={v(nombreCampo)}
                      aria-invalid={invalido(nombreCampo)}
                    />
                  </Campo>
                );
              })}
            </Fragment>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Salud y entrenamiento</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {PREGUNTAS.map((p) => (
            <Campo key={p.campo} etiqueta={p.etiqueta} htmlFor={p.campo} error={e(p.campo)} ayuda={p.ayuda}>
              <Textarea id={p.campo} name={p.campo} rows={3} maxLength={1000} defaultValue={v(p.campo)} aria-invalid={invalido(p.campo)} />
            </Campo>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Autorización de datos *</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">{TEXTO_AUTORIZACION}</p>
          <label className="flex items-start gap-3 rounded-lg border p-3 text-sm font-medium">
            <input
              type="checkbox"
              name="autorizacion"
              defaultChecked={v("autorizacion") === "on"}
              aria-invalid={invalido("autorizacion")}
              className="mt-0.5 size-5 accent-primary"
            />
            Acepto la autorización de tratamiento de mis datos.
          </label>
          {e("autorizacion") && <p className="text-xs text-destructive">{e("autorizacion")}</p>}
        </CardContent>
      </Card>

      <Button type="submit" size="lg" disabled={enviando} className="w-full sm:w-auto sm:self-end">
        {enviando ? "Enviando…" : "Enviar mis datos"}
      </Button>
    </form>
  );
}
