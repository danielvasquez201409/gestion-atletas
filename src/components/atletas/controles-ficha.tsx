"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Campo, ErrorFormulario, Selector } from "@/components/formulario/campos";
import { MEDIDAS, TIPOS_MEDIDA } from "@/lib/medidas";
import { ESTADOS_LESION } from "@/lib/opciones";
import { TESTS, TIPOS_TEST, esTecnico, esTipoTest, type TipoTest } from "@/lib/tests";
import { ESTADO_INICIAL, type EstadoFormulario } from "@/lib/validacion/formulario";

type AccionFormulario = (previo: EstadoFormulario, formData: FormData) => Promise<EstadoFormulario>;

/** Botón que ejecuta una acción del servidor, con confirmación opcional. */
export function BotonAccion({
  accion,
  confirmar,
  irA,
  children,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "onClick" | "action"> & {
  accion: () => Promise<void>;
  /** Pregunta de confirmación antes de ejecutar. */
  confirmar?: string;
  /** Página a la que ir cuando la acción termina bien (por ejemplo, tras borrar). */
  irA?: string;
}) {
  const [pendiente, iniciar] = useTransition();
  const router = useRouter();
  return (
    <Button
      {...props}
      disabled={pendiente || props.disabled}
      onClick={() => {
        if (confirmar && !window.confirm(confirmar)) return;
        iniciar(async () => {
          try {
            await accion();
            if (irA) router.push(irA);
          } catch {
            window.alert("No se pudo completar la acción. Revisa tu conexión e inténtalo de nuevo.");
          }
        });
      }}
    >
      {pendiente ? "…" : children}
    </Button>
  );
}

/** Lista para cambiar el estado de una lesión al instante. */
export function SelectorEstadoLesion({
  estado,
  cambiar,
}: {
  estado: string;
  cambiar: (estado: string) => Promise<void>;
}) {
  const [pendiente, iniciar] = useTransition();
  return (
    <Selector
      aria-label="Estado de la lesión"
      opciones={ESTADOS_LESION}
      defaultValue={estado}
      disabled={pendiente}
      className="h-8 w-auto text-sm"
      onChange={(e) => {
        const nuevo = e.target.value;
        iniciar(async () => {
          try {
            await cambiar(nuevo);
          } catch {
            window.alert("No se pudo cambiar el estado. Inténtalo de nuevo.");
          }
        });
      }}
    />
  );
}

function useFormulario(accion: AccionFormulario) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL);
  const e = (campo: string) => estado.errores?.[campo];
  // Tras un error se conservan los valores; tras guardar, el formulario queda vacío.
  const v = (campo: string, porDefecto = "") => (estado.ok ? porDefecto : (estado.valores?.[campo] ?? porDefecto));
  return { estado, enviar, enviando, e, v, clave: JSON.stringify(estado) };
}

/** Test de velocidad crítica de nado: 400 m y 200 m; guarda la CSS como ritmo umbral de natación. */
export function FormularioTestCss({ accion, hoy }: { accion: AccionFormulario; hoy: string }) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  return (
    <form action={enviar} key={clave} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-start" noValidate>
      <Campo etiqueta="Tiempo 400 m" htmlFor="css-400" error={e("tiempo_400")} ayuda="Como 6:40">
        <Input
          id="css-400"
          name="tiempo_400"
          inputMode="numeric"
          defaultValue={v("tiempo_400")}
          aria-invalid={e("tiempo_400") ? true : undefined}
        />
      </Campo>
      <Campo etiqueta="Tiempo 200 m" htmlFor="css-200" error={e("tiempo_200")} ayuda="Como 3:10">
        <Input
          id="css-200"
          name="tiempo_200"
          inputMode="numeric"
          defaultValue={v("tiempo_200")}
          aria-invalid={e("tiempo_200") ? true : undefined}
        />
      </Campo>
      <Campo etiqueta="Fecha del test" htmlFor="css-fecha" error={e("fecha")}>
        <Input id="css-fecha" name="fecha" type="date" defaultValue={v("fecha", hoy)} />
      </Campo>
      <Button type="submit" disabled={enviando} className="h-9 sm:mt-[22px]">
        {enviando ? "Calculando…" : "Calcular y guardar"}
      </Button>
      <div className="sm:col-span-4">
        <ErrorFormulario mensaje={estado.error} />
      </div>
    </form>
  );
}

/** Registrar un valor nuevo de peso, estatura o umbral (queda en el historial). */
export function FormularioMedida({ accion, hoy }: { accion: AccionFormulario; hoy: string }) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  return (
    <form action={enviar} key={clave} className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-start" noValidate>
      <Campo etiqueta="Medida" htmlFor="medida-tipo" error={e("tipo")}>
        <Selector
          id="medida-tipo"
          name="tipo"
          opciones={TIPOS_MEDIDA.map((t) => ({ valor: t, etiqueta: `${MEDIDAS[t].etiqueta} (${MEDIDAS[t].unidad})` }))}
          defaultValue={v("tipo", "ftp")}
        />
      </Campo>
      <Campo etiqueta="Valor" htmlFor="medida-valor" error={e("valor")} ayuda="Ritmos como 4:35">
        <Input id="medida-valor" name="valor" defaultValue={v("valor")} aria-invalid={e("valor") ? true : undefined} />
      </Campo>
      <Campo etiqueta="Fecha" htmlFor="medida-fecha" error={e("fecha")}>
        <Input id="medida-fecha" name="fecha" type="date" defaultValue={v("fecha", hoy)} />
      </Campo>
      <Button type="submit" disabled={enviando} className="h-9 sm:mt-[22px]">
        {enviando ? "Guardando…" : "Guardar"}
      </Button>
      <div className="sm:col-span-4">
        <ErrorFormulario mensaje={estado.error} />
      </div>
    </form>
  );
}

/** Agregar un objetivo deportivo. */
export function FormularioObjetivo({ accion, hayPrincipal }: { accion: AccionFormulario; hayPrincipal: boolean }) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  return (
    <form action={enviar} key={clave} className="grid gap-3 sm:grid-cols-2" noValidate>
      <Campo etiqueta="Carrera o meta *" htmlFor="obj-descripcion" error={e("descripcion")} className="sm:col-span-2">
        <Input
          id="obj-descripcion"
          name="descripcion"
          placeholder="Ej.: Ironman 70.3 Cartagena"
          defaultValue={v("descripcion")}
          aria-invalid={e("descripcion") ? true : undefined}
        />
      </Campo>
      <Campo etiqueta="Fecha" htmlFor="obj-fecha" error={e("fecha_objetivo")}>
        <Input id="obj-fecha" name="fecha_objetivo" type="date" defaultValue={v("fecha_objetivo")} />
      </Campo>
      <Campo etiqueta="Resultado buscado" htmlFor="obj-meta" error={e("meta")}>
        <Input id="obj-meta" name="meta" placeholder="Ej.: Bajar de 5 horas" defaultValue={v("meta")} />
      </Campo>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          name="principal"
          className="size-4 accent-primary"
          defaultChecked={estado.ok || !estado.valores ? !hayPrincipal : estado.valores.principal === "on"}
        />
        Marcar como objetivo principal
      </label>
      <ErrorFormulario mensaje={estado.error} />
      <div className="sm:col-span-2">
        <Button type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : "Agregar objetivo"}
        </Button>
      </div>
    </form>
  );
}

/** Registrar un antecedente o lesión osteomuscular. */
export function FormularioLesion({ accion }: { accion: AccionFormulario }) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  return (
    <form action={enviar} key={clave} className="grid gap-3 sm:grid-cols-3" noValidate>
      <Campo etiqueta="Zona *" htmlFor="les-zona" error={e("zona")}>
        <Input
          id="les-zona"
          name="zona"
          placeholder="Ej.: Rodilla derecha"
          defaultValue={v("zona")}
          aria-invalid={e("zona") ? true : undefined}
        />
      </Campo>
      <Campo etiqueta="Fecha" htmlFor="les-fecha" error={e("fecha")}>
        <Input id="les-fecha" name="fecha" type="date" defaultValue={v("fecha")} />
      </Campo>
      <Campo etiqueta="Estado" htmlFor="les-estado" error={e("estado")}>
        <Selector id="les-estado" name="estado" opciones={ESTADOS_LESION} defaultValue={v("estado", "activa")} />
      </Campo>
      <Campo etiqueta="Descripción" htmlFor="les-descripcion" error={e("descripcion")} className="sm:col-span-3">
        <Input id="les-descripcion" name="descripcion" placeholder="Ej.: Tendinitis rotuliana" defaultValue={v("descripcion")} />
      </Campo>
      <Campo etiqueta="Notas" htmlFor="les-notas" error={e("notas")} className="sm:col-span-3">
        <Textarea id="les-notas" name="notas" rows={2} defaultValue={v("notas")} />
      </Campo>
      <ErrorFormulario mensaje={estado.error} />
      <div className="sm:col-span-3">
        <Button type="submit" disabled={enviando}>
          {enviando ? "Guardando…" : "Agregar lesión"}
        </Button>
      </div>
    </form>
  );
}

/** Registrar un test: los campos cambian según el tipo (CSS, FTP, 5 km o técnico). */
export function FormularioTest({ accion, hoy }: { accion: AccionFormulario; hoy: string }) {
  const { estado, enviar, enviando, e, v, clave } = useFormulario(accion);
  // El tipo elegido vive dentro del formulario (con su key): tras guardar, React reinicia el
  // formulario y el selector vuelve a CSS, así que los campos también deben volver a CSS.
  return (
    <form action={enviar} key={clave} className="flex flex-col gap-3" noValidate>
      <CamposTest hoy={hoy} e={e} v={v} />
      <ErrorFormulario mensaje={estado.error} />
      <BotonGuardarTest enviando={enviando} />
    </form>
  );
}

function BotonGuardarTest({ enviando }: { enviando: boolean }) {
  return (
    <Button type="submit" disabled={enviando} className="w-fit">
      {enviando ? "Guardando…" : "Guardar test"}
    </Button>
  );
}

function CamposTest({
  hoy,
  e,
  v,
}: {
  hoy: string;
  e: (campo: string) => string | undefined;
  v: (campo: string, porDefecto?: string) => string;
}) {
  const inicial = v("tipo", "css");
  const [tipo, setTipo] = useState<TipoTest>(esTipoTest(inicial) ? inicial : "css");
  const tecnico = esTecnico(tipo);

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta="Test" htmlFor="test-tipo" error={e("tipo")}>
          <Selector
            id="test-tipo"
            name="tipo"
            value={tipo}
            onChange={(ev) => esTipoTest(ev.target.value) && setTipo(ev.target.value)}
            opciones={TIPOS_TEST.map((t) => ({ valor: t, etiqueta: `${TESTS[t].deporte}: ${TESTS[t].etiqueta}` }))}
          />
        </Campo>
        <Campo etiqueta="Fecha del test" htmlFor="test-fecha" error={e("fecha")}>
          <Input id="test-fecha" name="fecha" type="date" max={hoy} defaultValue={v("fecha", hoy)} />
        </Campo>
      </div>
      <p className="text-xs text-muted-foreground">{TESTS[tipo].ayuda}</p>

      {tipo === "css" && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo etiqueta="Tiempo 400 m" htmlFor="test-400" error={e("tiempo_400")} ayuda="Como 6:40">
            <Input id="test-400" name="tiempo_400" inputMode="numeric" defaultValue={v("tiempo_400")} aria-invalid={e("tiempo_400") ? true : undefined} />
          </Campo>
          <Campo etiqueta="Tiempo 200 m" htmlFor="test-200" error={e("tiempo_200")} ayuda="Como 3:10">
            <Input id="test-200" name="tiempo_200" inputMode="numeric" defaultValue={v("tiempo_200")} aria-invalid={e("tiempo_200") ? true : undefined} />
          </Campo>
        </div>
      )}
      {tipo === "ftp" && (
        <Campo etiqueta="Potencia media de 20 min (W)" htmlFor="test-p20" error={e("potencia_20")} ayuda="Como 250" className="sm:max-w-xs">
          <Input id="test-p20" name="potencia_20" inputMode="numeric" defaultValue={v("potencia_20")} aria-invalid={e("potencia_20") ? true : undefined} />
        </Campo>
      )}
      {tipo === "5k" && (
        <Campo etiqueta="Tiempo de 5 km" htmlFor="test-5k" error={e("tiempo_5k")} ayuda="Como 22:30" className="sm:max-w-xs">
          <Input id="test-5k" name="tiempo_5k" inputMode="numeric" defaultValue={v("tiempo_5k")} aria-invalid={e("tiempo_5k") ? true : undefined} />
        </Campo>
      )}
      <Campo etiqueta={tecnico ? "Anotaciones" : "Notas (opcional)"} htmlFor="test-notas" error={e("notas")}>
        <Textarea
          id="test-notas"
          name="notas"
          rows={tecnico ? 5 : 2}
          maxLength={4000}
          defaultValue={v("notas")}
          aria-invalid={e("notas") ? true : undefined}
          placeholder={tipo === "bikefit" ? "Altura y retroceso del sillín, alcance, calas, observaciones del pedaleo…" : undefined}
        />
      </Campo>
    </>
  );
}
