# Base de datos

Proyecto de Supabase: `nivbuozrrdcbdnzprexj` (región São Paulo).

## Migraciones

| Archivo | Qué hace |
|---|---|
| `migrations/*_esquema_inicial.sql` | Las 12 tablas de la Fase 1 con sus restricciones (sin duplicados de semanas ni de ciclos, semanas que empiezan en lunes, un objetivo principal, una pausa abierta, pagos solo a ciclos del mismo atleta). |
| `migrations/*_reglas_de_acceso.sql` | RLS: solo el entrenador con sesión iniciada ve o cambia datos. Quien no inició sesión no tiene permisos. |
| `migrations/*_acceso_sin_verificacion_dos_pasos.sql` | Quita la exigencia de verificación en dos pasos: basta con correo y contraseña del usuario registrado como entrenador. |
| `migrations/*_segmento_carrera_inicial.sql` | Agrega el primer tramo a pie (`carrera_inicial`) para duatlón (running, ciclismo, running) y acuatlón (atletismo, natación, atletismo). |
| `migrations/*_tests_atleta.sql` | Tabla `test_atleta`: tests de CSS, FTP, 5 km y técnicos (natación, bikefit, trote), con fecha. CSS y FTP enlazan el umbral que crearon en `medida_atleta` (`medida_id`). |
| `migrations/*_invitaciones_registro.sql` | Tabla `invitacion` para el registro del atleta con enlace personal. Se guarda solo la huella sha256 del token. Sin sesión no hay permisos sobre la tabla: solo las funciones `invitacion_vigente` y `responder_invitacion` (un solo uso, 7 días). |

Aplicar migraciones nuevas al proyecto (PowerShell, desde la carpeta del proyecto):

```powershell
npx.cmd supabase login
npx.cmd supabase link --project-ref nivbuozrrdcbdnzprexj
npx.cmd supabase db push --remote
```

Sin `--remote`, esta versión de la herramienta intenta usar una base local (Docker) y falla. `link` puede pedir la contraseña de la base de datos. Se escribe en la terminal y nunca se guarda en el repositorio.

## Registrar al entrenador (paso 3)

Las reglas exigen que el usuario esté en `privado.entrenador`. Después de crear la cuenta del entrenador en
**Authentication > Users**, se ejecuta una vez en el **SQL Editor** de Supabase:

```sql
insert into privado.entrenador (user_id)
select id from auth.users where email = 'CORREO_DEL_ENTRENADOR';
```

## Unidades

- Montos: pesos colombianos enteros (`bigint`).
- Fechas de calendario: `date` en hora de Colombia (`privado.hoy_colombia()`).
- Tiempos de carrera: `interval` (por ejemplo `05:12:33`).
- `medida_atleta.valor`: peso en kg, estatura en cm, ftp en vatios, ritmos en segundos (por km o por 100 m), frecuencia cardíaca en ppm.
