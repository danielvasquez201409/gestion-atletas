@AGENTS.md

# Gestión de atletas: guía del proyecto

Herramienta web de uso propio de un entrenador para gestionar atletas, carreras, control semanal y pagos.

- Requisitos: `../Requisitos Fase 1 - Plataforma de gestión de atletas.docx`
- Plan por pasos: `../PLAN_CONSTRUCCION.md`. Trabajar un paso a la vez y cumplir su "Listo cuando" antes de seguir.

## Stack

- Next.js 16 (App Router, Turbopack) con **Cache Components activo**: todo acceso a datos por solicitud (`connection()`, cookies, base de datos) va dentro de `<Suspense>`, o la compilación falla.
- Tailwind CSS 4 y shadcn/ui (estilo `base-nova`, sobre `@base-ui/react`). La utilidad `cn` viene del paquete `cn` (de shadcn), reexportada en `src/lib/utils.ts`.
- Vitest para pruebas unitarias (`src/**/*.test.ts`).
- Supabase (Postgres, Auth con correo y contraseña, y RLS) a partir del paso 2. Despliegue en Netlify (plan gratuito).

## Acceso (paso 3)

- `src/proxy.ts` (antes "middleware") protege todo: sin sesión → `/ingresar`; más de 30 min sin actividad (cookie `ultima_actividad`) → cierra sesión.
- Grupos de rutas: `src/app/(app)` con menú y control de inactividad; `src/app/(acceso)` sin menú.
- Supabase: `crearClienteServidor()` en servidor (dentro de `<Suspense>`), `crearClienteNavegador()` en componentes cliente. En el servidor usar `getClaims()`, nunca `getSession()`.
- La segunda barrera son las reglas RLS: solo el usuario en `privado.entrenador` ve datos. Sin verificación en dos pasos (decisión del entrenador, 15 dic 2026).

## Datos y formularios (paso 4)

- Tipos de la base en `src/lib/supabase/tipos-bd.ts` (generado: `npm.cmd run tipos:bd` tras cada migración).
- Lecturas en `src/lib/datos/` (server-only); acciones en un archivo `acciones.ts` con "use server". Cada acción empieza con `clienteConSesion()` (una acción se puede llamar con un POST directo).
- Validación con zod en `src/lib/validacion/`, con pruebas. Los formularios usan `useActionState` y devuelven `EstadoFormulario` (errores por campo y valores escritos).
- Tras guardar: `refresh()` de `next/cache` o `redirect()`.
- Opciones (disciplina, nivel, sexo, estados) en `src/lib/opciones.ts`; medidas y umbrales con unidades y rangos en `src/lib/medidas.ts` (ritmos se guardan en segundos).
- La FC máxima y la FC umbral van por deporte (`fc_*_bici`, `fc_*_trote`): el corazón de algunos atletas responde distinto (decisión del entrenador, 17 dic 2026). Las zonas de FC de cada deporte usan su propia FC umbral (Coggan en ambos). Las respuestas de registro antiguas con `fc_max`/`fc_umbral` se pasan a los dos (`FC_ANTERIOR`).
- Lo que lee la ruta (`usePathname`, params) va dentro de `<Suspense>`.

## Reglas

- Interfaz y textos en español. Moneda COP en enteros (`src/lib/moneda.ts`).
- Fechas de calendario como texto `AAAA-MM-DD` en hora de Colombia (`src/lib/fechas.ts`). Nunca usar `new Date()` directamente para decidir "hoy".
- La lógica de cobros y semanas va en funciones puras con pruebas, separada de las pantallas.
  - Semanas: `src/lib/semanas.ts`. Cobros: `src/lib/cobros.ts` (fechas de cobro, generación de ciclos, tarifas, reparto de pagos, estados, pausas y resúmenes).
  - Los ciclos solo se generan con tarifa vigente en su fecha: los cobros arrancan con la primera tarifa del atleta.
  - Reactivar un atleta inactivo debe fijar una nueva fecha_base_cobro (como Reanudar), para no generar ciclos de los meses en que estuvo inactivo.
- Borrar un atleta (botón al final de la ficha) borra en cascada todo su historial, pagos incluidos. Pide escribir su nombre, y la acción lo vuelve a revisar (`nombreCoincide` en `src/lib/borrado.ts`). Para quien solo deja de entrenar se usa Inactivar.
- Diseñar primero para el celular: barra inferior en móvil y barra lateral desde `md`.
- Nunca subir secretos: `.env.local` está ignorado y `.env.example` va sin valores.

## Comandos (PowerShell)

- `npm.cmd run dev`: servidor local en http://localhost:3000
- `npm.cmd test`: pruebas
- `npm.cmd run lint`: revisión de estilo
- `npm.cmd run build`: compilación de producción

## Respaldos (paso 10)

- Viven en el repositorio privado `gestion-atletas-respaldos` (carpeta hermana `../gestion-atletas-respaldos`), no en este.
- Tarea diaria de GitHub Actions: `pg_dump` de `public` y `privado`, cifrado AES-256, restauración de prueba en un Postgres 17 vacío y comparación de filas; las copias van a la rama `copias` (últimas 30).
- Tras una migración que agregue extensiones o dependa de algo de Supabase fuera de `public`/`privado`, revisar `scripts/imitacion-supabase.sql` de ese repositorio, o la prueba diaria fallará.
- Restaurar: `RESTAURAR.md` de ese repositorio.

## Registro del atleta con enlace

- Atletas → Invitar: el entrenador crea un enlace `/registro/<token>` (un solo uso, 7 días). En la base solo va la huella sha256 del token (`src/lib/invitaciones.ts`), así que el enlace se muestra una sola vez.
- `/registro/<token>` es la única ruta pública (`esRutaPublica` en `src/lib/sesion.ts`, usada por `proxy.ts`). Usa `crearClientePublico()` (rol anon, sin cookies) y solo llama a las funciones `invitacion_vigente` y `responder_invitacion`.
- Las respuestas se validan al enviarlas (`validarRegistro`) y otra vez al aceptarlas: `leerRespuestas` → `respuestasAValores` llenan el formulario "Nuevo atleta" para revisarlas. Crear la ficha usa `insertarAtletaNuevo` (`src/lib/datos/crear-atleta.ts`), igual que "Nuevo atleta".

## Tests del atleta

- Tipos, vigencia (8 semanas CSS, FTP y 5 km; 20 semanas los técnicos), cálculos y validación en `src/lib/tests.ts` (funciones puras, con pruebas).
- Guardar un test de CSS o FTP crea también el umbral en `medida_atleta` con la fecha del test (`guardarTest` en `src/lib/datos/tests.ts`); borrar el test borra ese umbral.
- Sección "Tests" en la ficha (`src/components/atletas/seccion-tests.tsx`) y vista general en `/atletas/tests`.

## Planilla de seguimiento (Google Sheets)

- Semana → Conectar planilla (`/semana/planilla`) genera un script de Google (`scriptPlanilla` en `src/lib/planilla.ts`) con una clave propia; en la base solo va su huella (`privado.planilla`). Generar otra invalida la anterior.
- El script llama a `public.planilla_marcar` (rol anon, autorizado por la clave): "retro" → analizada, "plan" → planeada, casilla vacía → desmarca. La semana sale del día escrito (`privado.fecha_de_casilla`); el atleta, del nombre de la columna B (exacto o por inicios de palabra, uno solo).
- Si una migración cambia `semana_control` o `atleta`, revisar esa función.

## Análisis de video de bici (bikefit)

- Ficha → Tests → Bikefit → Analizar video (`/atletas/[id]/bikefit`). El video se analiza en el navegador con MediaPipe Pose (`src/lib/bikefit-video.ts`) y nunca se sube. Los archivos WebAssembly se copian a `public/mediapipe` (ignorado en git) con `scripts/copiar-mediapipe.mjs` antes de dev y build; el modelo se descarga de Google.
- Cálculos puros en `src/lib/bikefit.ts` (ángulos, pedaladas, resumen lateral y frontal, rangos de partida), con pruebas. Validación en `src/lib/validacion/bikefit.ts`.
- Se guarda como test `bikefit` con `analisis` (jsonb) y hasta 3 `fotos` en el espacio privado de Storage `analisis` (`<atleta>/<test>/<n>.jpg`). Borrar el test o el atleta borra sus fotos. Las copias diarias no incluyen las fotos.
- Rangos editables en `rangos_bikefit` (una fila); sin fila se usan `RANGOS_INICIALES`. Solo modalidades ruta y tri larga distancia (decisión del entrenador).

## Análisis de video de trote

- Ficha → Tests → Técnica de trote → Analizar video (`/atletas/[id]/trote`). Usa el mismo componente `Analizador` que la bici (`deporte="trote"`: 60 cuadros/s, tramo de hasta 15 s). Vistas lateral y frontal; en cinta o en la calle con la cámara quieta.
- Cálculos puros en `src/lib/trote.ts`, con pruebas: pisadas (pie en la línea del piso), cadencia, rodilla y tibia al contacto, rodilla en apoyo, codo; informativas: pisada, sobrezancada, cadera al despegue, tiempo de contacto. Frontal: aterrizaje respecto al eje central (% del ancho de cadera, negativo = cruza) y caída de la cadera contraria. El tronco lo mide el entrenador con «Medir ángulo» (decisión suya). El botón «Apoyo medio» salta al cuadro en que la cadera pasa sobre el tobillo; la medida «Rodilla en apoyo» sigue siendo la flexión máxima del apoyo (se quitó el botón «Rodilla máx.»: decisión del entrenador). «Trayectoria del talón» (activo por defecto) dibuja el talón durante la última zancada (120 / cadencia s) hasta el cuadro actual.
- Se guarda como test `tecnico_trote` (`analisis` con `deporte: "trote"`, fotos igual que bici). Rangos en `rangos_trote`; una medida que falte en los rangos guardados queda informativa. Cadencia de referencia 175–185.

## Análisis de video de natación (crol)

- Ficha → Tests → Técnica de natación → Analizar video (`/atletas/[id]/natacion`), componente `AnalizadorNatacion`. Fuera del agua el detector automático falla (espuma, reflejos), así que el entrenador elige el cuadro y marca los puntos; «Sugerir puntos» usa MediaPipe solo en ese cuadro. Se probó seguir los puntos cuadro a cuadro y se descartó por los reflejos del agua (decisión del entrenador).
- Cálculos puros en `src/lib/natacion.ts`, con pruebas. Herramienta principal «Medir ángulo» (interno y externo = 360° − interno; va a las notas). Marcas con rango: codo antes de salir, inclinación del cuerpo y, en la frontal, el entrenador traza el eje del cuerpo (se ve en todo el video) y la línea hombro→mano de cada entrada: ángulo respecto al eje (positivo = hacia el eje) y si lo cruza. Se quitó «codo en el agarre» (requiere toma subacuática; decisión del entrenador). Informativas: cabeza, frecuencia de brazada y brazadas por respiración.
- Se guarda como test `tecnico_natacion` (`analisis` con `deporte: "natacion"`, fotos igual que bici). Rangos en `rangos_natacion`.

## Tests y cuadrantes (Quadrant Analysis de Coggan)

- Ficha → «Tests y cuadrantes» (`/atletas/[id]/cuadrantes`: histórico y comparación; `/nuevo`: analizar; `/[analisis]`: detalle; `/comparar?a=&b=`). El .fit se lee en el navegador con el SDK oficial de Garmin (`@garmin/fitsdk`, `src/lib/fit.ts`) y nunca se sube ni se guarda. También acepta .fit.gz (Strava) y .zip (Garmin Connect): `src/lib/archivo-fit.ts` los descomprime según su contenido.
- Cálculos puros en `src/lib/cuadrantes.ts`, con pruebas: AEPF y CPV, cuadrantes respecto al cruce (FTP y cadencia de umbral), serie por segundo (huecos ≤ 5 s del registro inteligente se rellenan), mejores 20 min, mejor minuto, tramo de la rampa, esfuerzo de 5 min previo, avisos al comparar. Prueba de referencia: 250 W, 90 rpm, biela 172,5 mm → 153,8 N y 1,626 m/s.
- Protocolos del test: 20 min (por defecto, FTP 95 %), rampa (FTP 75 % del mejor minuto; la cadencia la pone el entrenador, se sugiere la del último test de 20 min; aviso de no interpretar cuadrantes) y manual. FTP y cadencia siempre editables.
- Se guarda en `analisis_cuadrantes` con la imagen PNG del gráfico en Storage `analisis` (`<atleta>/<analisis>/cuadrantes.png`; dibujo en `src/lib/cuadrantes-grafico.ts`). Un test también crea un test `ftp` (con `protocolo_ftp`) y el umbral de FTP en `medida_atleta`. Carreras y entrenamientos guardan su test de referencia (por defecto el más reciente hasta su fecha).
- El largo de biela vive en `atleta.biela_mm` (formulario del atleta; se actualiza al guardar un análisis).
