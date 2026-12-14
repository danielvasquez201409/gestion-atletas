-- =============================================================================
-- Paso 2 · Reglas de acceso (Row Level Security)
-- Los datos solo los ve y modifica el entrenador:
--   1. con sesión iniciada,
--   2. con la verificación en dos pasos completada (nivel aal2), y
--   3. siendo el usuario registrado en privado.entrenador.
-- El punto 3 protege aunque por error se habilite el registro público de cuentas.
-- =============================================================================

-- Usuario autorizado. Se agrega a mano una sola vez, después de crear la cuenta
-- (ver supabase/README-base-de-datos.md). No lo expone la API de datos.
create table privado.entrenador (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  creado_en  timestamptz not null default now()
);

alter table privado.entrenador enable row level security;  -- sin políticas: nadie la lee por la API

create or replace function privado.es_entrenador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal') = 'aal2', false)
     and exists (select 1 from privado.entrenador e where e.user_id = (select auth.uid()));
$$;

-- Las políticas y los valores por defecto usan funciones de este esquema.
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;
revoke all on all functions in schema privado from public, anon;
grant execute on function privado.es_entrenador() to authenticated;
grant execute on function privado.hoy_colombia() to authenticated;

-- Quien no inició sesión no tiene ningún permiso sobre las tablas.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

grant select, insert, update, delete on all tables in schema public to authenticated;

-- Activar RLS y crear una única política "solo el entrenador" en cada tabla.
do $$
declare
  tabla text;
begin
  foreach tabla in array array[
    'atleta', 'medida_atleta', 'objetivo', 'lesion',
    'carrera', 'carrera_segmento', 'semana_control',
    'tarifa', 'ciclo_cobro', 'pago', 'pago_ciclo', 'pausa'
  ] loop
    execute format('alter table public.%I enable row level security', tabla);
    execute format(
      'create policy solo_entrenador on public.%I for all to authenticated '
      'using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()))',
      tabla
    );
  end loop;
end;
$$;
