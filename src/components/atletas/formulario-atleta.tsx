"use client";

import { Fragment, useActionState, useState } from "react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, ErrorFormulario, Selector } from "@/components/formulario/campos";
import { DISCIPLINAS, NIVELES, SEXOS } from "@/lib/opciones";
import { GRUPOS_MEDIDA, MEDIDAS } from "@/lib/medidas";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/validacion/formulario";
import type { Atleta } from "@/lib/datos/atletas";

type Props = {
  accion: (previo: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;
  /** Datos actuales al editar. Sin ellos, el formulario es de creación. */
  atleta?: Atleta;
  /** Fecha de hoy en Colombia, para sugerir la fecha de inicio al crear. */
  hoy: string;
  urlCancelar: string;
  /** Valores para llenar el formulario de creación (por ejemplo, un registro del atleta). */
  valoresIniciales?: Record<string, string>;
  /** Texto del botón de guardar al crear. */
  textoCrear?: string;
};

export function FormularioAtleta({ accion, atleta, hoy, urlCancelar, valoresIniciales, textoCrear = "Crear atleta" }: Props) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL);
  const creando = !atleta;

  // Tras un error, React limpia el formulario: se vuelve a llenar con lo que se escribió.
  const v = (campo: keyof Atleta | string): string => {
    if (estado.valores && campo in estado.valores) return estado.valores[campo];
    if (!estado.valores && valoresIniciales && campo in valoresIniciales) return valoresIniciales[campo];
    const actual = atleta?.[campo as keyof Atleta];
    if (actual === null || actual === undefined) return "";
    return String(actual);
  };
  const e = (campo: string) => estado.errores?.[campo];
  const invalido = (campo: string) => (e(campo) ? true : undefined);

  const [autorizado, setAutorizado] = useState(
    estado.valores
      ? estado.valores.autorizacion_datos === "on"
      : valoresIniciales
        ? valoresIniciales.autorizacion_datos === "on"
        : Boolean(atleta?.autorizacion_datos),
  );

  return (
    // key: al volver con error, los campos toman otra vez sus valores por defecto.
    <form action={enviar} key={JSON.stringify(estado.valores ?? {})} className="flex flex-col gap-5" noValidate>
      <ErrorFormulario mensaje={estado.error} />
      {estado.errores && !estado.error && (
        <ErrorFormulario mensaje="Revisa los campos marcados en rojo." />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Datos personales</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Nombre completo *" htmlFor="nombre" error={e("nombre")} className="sm:col-span-2">
            <Input id="nombre" name="nombre" required defaultValue={v("nombre")} aria-invalid={invalido("nombre")} autoComplete="off" />
          </Campo>
          <Campo etiqueta="Teléfono o correo" htmlFor="contacto" error={e("contacto")}>
            <Input id="contacto" name="contacto" defaultValue={v("contacto")} aria-invalid={invalido("contacto")} />
          </Campo>
          <Campo etiqueta="Fecha de nacimiento" htmlFor="fecha_nacimiento" error={e("fecha_nacimiento")}>
            <Input id="fecha_nacimiento" name="fecha_nacimiento" type="date" defaultValue={v("fecha_nacimiento")} aria-invalid={invalido("fecha_nacimiento")} />
          </Campo>
          <Campo etiqueta="Sexo" htmlFor="sexo" error={e("sexo")}>
            <Selector id="sexo" name="sexo" opciones={SEXOS} vacio="Sin indicar" defaultValue={v("sexo")} aria-invalid={invalido("sexo")} />
          </Campo>
          <Campo etiqueta="EPS" htmlFor="eps" error={e("eps")}>
            <Input id="eps" name="eps" defaultValue={v("eps")} aria-invalid={invalido("eps")} />
          </Campo>
          <Campo etiqueta="Contacto de emergencia: nombre" htmlFor="contacto_emergencia_nombre" error={e("contacto_emergencia_nombre")}>
            <Input id="contacto_emergencia_nombre" name="contacto_emergencia_nombre" defaultValue={v("contacto_emergencia_nombre")} />
          </Campo>
          <Campo etiqueta="Contacto de emergencia: teléfono" htmlFor="contacto_emergencia_telefono" error={e("contacto_emergencia_telefono")}>
            <Input id="contacto_emergencia_telefono" name="contacto_emergencia_telefono" type="tel" defaultValue={v("contacto_emergencia_telefono")} />
          </Campo>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Datos deportivos</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Disciplina principal" htmlFor="disciplina_principal" error={e("disciplina_principal")}>
            <Selector id="disciplina_principal" name="disciplina_principal" opciones={DISCIPLINAS} vacio="Sin indicar" defaultValue={v("disciplina_principal")} />
          </Campo>
          <Campo etiqueta="Nivel" htmlFor="nivel" error={e("nivel")}>
            <Selector id="nivel" name="nivel" opciones={NIVELES} vacio="Sin indicar" defaultValue={v("nivel")} />
          </Campo>
          <Campo etiqueta="Largo de biela (mm)" htmlFor="biela_mm" error={e("biela_mm")} ayuda="Para el análisis por cuadrantes. Suele venir grabado en la biela: 170, 172,5 o 175.">
            <Input id="biela_mm" name="biela_mm" inputMode="decimal" placeholder="172,5" defaultValue={v("biela_mm")} aria-invalid={invalido("biela_mm")} />
          </Campo>
          <Campo
            etiqueta="Fecha de inicio con el entrenador *"
            htmlFor="fecha_inicio"
            error={e("fecha_inicio")}
            ayuda="De esta fecha sale el día de cobro mensual."
          >
            <Input
              id="fecha_inicio"
              name="fecha_inicio"
              type="date"
              required
              defaultValue={v("fecha_inicio") || (creando ? hoy : "")}
              aria-invalid={invalido("fecha_inicio")}
            />
          </Campo>
        </CardContent>
      </Card>

      {creando && (
        <Card>
          <CardHeader>
            <CardTitle>Medidas y umbrales iniciales</CardTitle>
            <p className="text-sm text-muted-foreground">
              Opcional. Se guardan con la fecha de hoy y después se actualizan desde la ficha, conservando el historial.
            </p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            {GRUPOS_MEDIDA.map((grupo) => (
              <Fragment key={grupo.titulo}>
                <p className="col-span-full text-sm font-medium text-muted-foreground">{grupo.titulo}</p>
                {grupo.tipos.map((tipo) => {
                  const d = MEDIDAS[tipo];
                  const nombre = `medida_${tipo}`;
                  return (
                    <Campo key={tipo} etiqueta={`${d.etiqueta} (${d.unidad})`} htmlFor={nombre} error={e(nombre)}>
                      <Input
                        id={nombre}
                        name={nombre}
                        inputMode={d.formato === "ritmo" ? "text" : "decimal"}
                        placeholder={`Ej.: ${d.ejemplo}`}
                        defaultValue={v(nombre)}
                        aria-invalid={invalido(nombre)}
                      />
                    </Campo>
                  );
                })}
              </Fragment>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Autorización y notas</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="autorizacion_datos"
              className="mt-0.5 size-4 accent-primary"
              checked={autorizado}
              onChange={(ev) => setAutorizado(ev.target.checked)}
            />
            <span>El atleta autorizó el tratamiento de sus datos personales.</span>
          </label>
          {autorizado && (
            <Campo etiqueta="Fecha de la autorización *" htmlFor="fecha_autorizacion" error={e("fecha_autorizacion")} className="sm:max-w-xs">
              <Input
                id="fecha_autorizacion"
                name="fecha_autorizacion"
                type="date"
                defaultValue={v("fecha_autorizacion") || hoy}
                aria-invalid={invalido("fecha_autorizacion")}
              />
            </Campo>
          )}
          <Campo etiqueta="Notas" htmlFor="notas" error={e("notas")}>
            <Textarea id="notas" name="notas" rows={4} defaultValue={v("notas")} />
          </Campo>
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Link href={urlCancelar} className={buttonVariants({ variant: "ghost", size: "lg" })}>
          Cancelar
        </Link>
        <Button type="submit" size="lg" disabled={enviando}>
          {enviando ? "Guardando…" : creando ? textoCrear : "Guardar cambios"}
        </Button>
      </div>
    </form>
  );
}
