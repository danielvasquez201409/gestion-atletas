-- =============================================================================
-- Paso 2 · Esquema inicial de la Fase 1
-- Basado en la sección 4 de los requisitos, con los cambios acordados:
--   · atleta: eps, contacto de emergencia, fecha_base_cobro; sin "archivado"
--     (estados: activo, pausado, inactivo).
--   · carrera: posicion_categoria, posicion_general, clima y terreno.
--   · ciclo_cobro: en_pausa.
--   · semana_control: una sola nota por semana.
-- Convenciones: fechas de calendario como DATE en hora de Colombia; montos en
-- pesos colombianos como enteros (BIGINT); tiempos de carrera como INTERVAL.
-- =============================================================================

-- Funciones auxiliares en un esquema que no expone la API de datos.
create schema if not exists privado;

-- Fecha de hoy en Colombia (UTC-5, sin horario de verano).
create or replace function privado.hoy_colombia()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'America/Bogota')::date;
$$;

-- Mantiene actualizado_en al día en cada modificación.
create or replace function privado.marcar_actualizacion()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- atleta
-- -----------------------------------------------------------------------------
create table public.atleta (
  id                            uuid primary key default gen_random_uuid(),
  nombre                        text not null check (length(trim(nombre)) > 0),
  contacto                      text,
  fecha_nacimiento              date,
  sexo                          text check (sexo in ('femenino', 'masculino', 'otro')),
  eps                           text,
  contacto_emergencia_nombre    text,
  contacto_emergencia_telefono  text,
  disciplina_principal          text,
  nivel                         text,
  estado                        text not null default 'activo'
                                check (estado in ('activo', 'pausado', 'inactivo')),
  fecha_inicio                  date not null,
  -- Día de referencia para el cobro. Nace de fecha_inicio y se reemplaza al reanudar una pausa.
  fecha_base_cobro              date not null,
  autorizacion_datos            boolean not null default false,
  fecha_autorizacion            date,
  notas                         text,
  creado_en                     timestamptz not null default now(),
  actualizado_en                timestamptz not null default now(),
  constraint autorizacion_con_fecha
    check (not autorizacion_datos or fecha_autorizacion is not null)
);

comment on column public.atleta.fecha_base_cobro is
  'Día de referencia del cobro mensual. Si es 29, 30 o 31, el cobro cae el último día de cada mes.';

create trigger atleta_actualizado_en
  before update on public.atleta
  for each row execute function privado.marcar_actualizacion();

create index atleta_estado_idx on public.atleta (estado);

-- -----------------------------------------------------------------------------
-- medida_atleta: peso, estatura y umbrales con historial (cada cambio es una fila)
-- -----------------------------------------------------------------------------
create table public.medida_atleta (
  id         uuid primary key default gen_random_uuid(),
  atleta_id  uuid not null references public.atleta (id) on delete cascade,
  tipo       text not null check (tipo in (
               'peso',                   -- kg
               'estatura',               -- cm
               'ftp',                    -- vatios
               'ritmo_umbral_carrera',   -- segundos por km
               'ritmo_umbral_natacion',  -- segundos por 100 m
               'fc_max',                 -- pulsaciones por minuto
               'fc_umbral'               -- pulsaciones por minuto
             )),
  valor      numeric(8, 2) not null check (valor > 0),
  fecha      date not null default privado.hoy_colombia(),
  creado_en  timestamptz not null default now()
);

comment on column public.medida_atleta.valor is
  'Unidades según tipo: peso kg, estatura cm, ftp W, ritmos en segundos (por km o por 100 m), fc en ppm.';

create index medida_atleta_consulta_idx on public.medida_atleta (atleta_id, tipo, fecha desc);

-- -----------------------------------------------------------------------------
-- objetivo: varios por atleta, como máximo uno principal
-- -----------------------------------------------------------------------------
create table public.objetivo (
  id              uuid primary key default gen_random_uuid(),
  atleta_id       uuid not null references public.atleta (id) on delete cascade,
  descripcion     text not null check (length(trim(descripcion)) > 0),
  fecha_objetivo  date,
  meta            text,
  principal       boolean not null default false,
  creado_en       timestamptz not null default now()
);

create index objetivo_atleta_idx on public.objetivo (atleta_id);
create unique index objetivo_un_principal_por_atleta
  on public.objetivo (atleta_id) where principal;

-- -----------------------------------------------------------------------------
-- lesion: antecedentes y lesiones osteomusculares (sin exámenes médicos)
-- -----------------------------------------------------------------------------
create table public.lesion (
  id           uuid primary key default gen_random_uuid(),
  atleta_id    uuid not null references public.atleta (id) on delete cascade,
  zona         text not null check (length(trim(zona)) > 0),
  descripcion  text,
  fecha        date,
  estado       text not null default 'activa'
               check (estado in ('activa', 'en_recuperacion', 'resuelta')),
  notas        text,
  creado_en    timestamptz not null default now()
);

create index lesion_atleta_idx on public.lesion (atleta_id);

-- -----------------------------------------------------------------------------
-- carrera y sus tiempos por segmento
-- -----------------------------------------------------------------------------
create table public.carrera (
  id                  uuid primary key default gen_random_uuid(),
  atleta_id           uuid not null references public.atleta (id) on delete cascade,
  nombre              text not null check (length(trim(nombre)) > 0),
  fecha               date not null,
  lugar               text,
  tipo                text,     -- triatlón, duatlón, running, ciclismo...
  distancia           text,     -- 70.3, 10K, medio fondo ciclista...
  objetivo_previo     text,     -- tiempo o meta buscada
  resultado           interval check (resultado is null or resultado > interval '0'),  -- tiempo oficial
  posicion_categoria  integer check (posicion_categoria > 0),
  posicion_general    integer check (posicion_general > 0),
  clima               text,
  terreno             text,
  nutricion           text,
  notas               text,
  estado              text not null default 'planeada'
                      check (estado in ('planeada', 'completada')),
  creado_en           timestamptz not null default now()
);

create index carrera_atleta_fecha_idx on public.carrera (atleta_id, fecha);
create index carrera_fecha_idx on public.carrera (fecha);

create table public.carrera_segmento (
  id          uuid primary key default gen_random_uuid(),
  carrera_id  uuid not null references public.carrera (id) on delete cascade,
  segmento    text not null check (segmento in ('natacion', 't1', 'bici', 't2', 'carrera')),
  tiempo      interval not null check (tiempo > interval '0'),
  unique (carrera_id, segmento)
);

-- -----------------------------------------------------------------------------
-- semana_control: una fila por atleta activo y semana (lunes a domingo)
-- -----------------------------------------------------------------------------
create table public.semana_control (
  id              uuid primary key default gen_random_uuid(),
  atleta_id       uuid not null references public.atleta (id) on delete cascade,
  semana_inicio   date not null check (extract(isodow from semana_inicio) = 1),  -- siempre lunes
  analizada       boolean not null default false,
  fecha_analisis  date,
  planeada        boolean not null default false,
  fecha_plan      date,
  nota            text,   -- una nota corta por semana
  creado_en       timestamptz not null default now(),
  -- Evita filas duplicadas cuando la app genera la semana al abrirse.
  unique (atleta_id, semana_inicio),
  constraint analisis_con_fecha check (not analizada or fecha_analisis is not null),
  constraint plan_con_fecha     check (not planeada  or fecha_plan     is not null)
);

create index semana_control_semana_idx on public.semana_control (semana_inicio);

-- -----------------------------------------------------------------------------
-- Pagos: tarifas, ciclos de cobro, pagos, asignación de pagos a ciclos y pausas
-- -----------------------------------------------------------------------------
create table public.tarifa (
  id             uuid primary key default gen_random_uuid(),
  atleta_id      uuid not null references public.atleta (id) on delete cascade,
  valor_mensual  bigint not null check (valor_mensual > 0),  -- COP
  vigente_desde  date not null,
  creado_en      timestamptz not null default now(),
  unique (atleta_id, vigente_desde)
);

create table public.ciclo_cobro (
  id                 uuid primary key default gen_random_uuid(),
  atleta_id          uuid not null references public.atleta (id) on delete cascade,
  fecha_vencimiento  date not null,
  valor              bigint not null check (valor >= 0),  -- COP; se conserva aunque cambie la tarifa
  estado             text not null default 'pendiente'
                     check (estado in ('pendiente', 'parcial', 'pagado', 'pagado_adelantado')),
  -- Ciclo ya generado cuando el atleta se pausó; el entrenador resuelve ese cobro a mano.
  en_pausa           boolean not null default false,
  creado_en          timestamptz not null default now(),
  -- Evita ciclos duplicados cuando la app los genera al abrirse.
  unique (atleta_id, fecha_vencimiento)
);

create index ciclo_cobro_vencimiento_idx on public.ciclo_cobro (fecha_vencimiento);
create index ciclo_cobro_estado_idx on public.ciclo_cobro (estado);

create table public.pago (
  id         uuid primary key default gen_random_uuid(),
  atleta_id  uuid not null references public.atleta (id) on delete cascade,
  fecha      date not null default privado.hoy_colombia(),
  monto      bigint not null check (monto > 0),  -- COP
  medio      text,  -- efectivo, transferencia, Nequi...
  nota       text,
  creado_en  timestamptz not null default now()
);

create index pago_atleta_fecha_idx on public.pago (atleta_id, fecha);
create index pago_fecha_idx on public.pago (fecha);

create table public.pago_ciclo (
  id              uuid primary key default gen_random_uuid(),
  pago_id         uuid not null references public.pago (id) on delete cascade,
  ciclo_id        uuid not null references public.ciclo_cobro (id) on delete cascade,
  monto_asignado  bigint not null check (monto_asignado > 0),  -- COP
  unique (pago_id, ciclo_id)
);

create index pago_ciclo_ciclo_idx on public.pago_ciclo (ciclo_id);

-- Un pago solo puede cubrir ciclos del mismo atleta.
create or replace function privado.validar_pago_ciclo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select atleta_id from public.pago where id = new.pago_id)
     is distinct from
     (select atleta_id from public.ciclo_cobro where id = new.ciclo_id) then
    raise exception 'El pago y el ciclo deben ser del mismo atleta.';
  end if;
  return new;
end;
$$;

create trigger pago_ciclo_mismo_atleta
  before insert or update on public.pago_ciclo
  for each row execute function privado.validar_pago_ciclo();

create table public.pausa (
  id                 uuid primary key default gen_random_uuid(),
  atleta_id          uuid not null references public.atleta (id) on delete cascade,
  fecha_pausa        date not null,
  fecha_reanudacion  date check (fecha_reanudacion is null or fecha_reanudacion >= fecha_pausa),
  motivo             text,
  creado_en          timestamptz not null default now()
);

create index pausa_atleta_idx on public.pausa (atleta_id, fecha_pausa desc);
-- Como máximo una pausa abierta (sin reanudar) por atleta.
create unique index pausa_una_abierta_por_atleta
  on public.pausa (atleta_id) where fecha_reanudacion is null;
