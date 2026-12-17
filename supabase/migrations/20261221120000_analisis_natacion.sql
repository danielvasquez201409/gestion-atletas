-- =============================================================================
-- Análisis de video de natación (crol)
-- Se guarda como test 'tecnico_natacion' con las mismas columnas analisis y fotos que
-- el de bici (migración 20261219120000_analisis_bici). Aquí solo van los rangos de
-- referencia de natación, editables por el entrenador (una sola fila).
-- =============================================================================

create table public.rangos_natacion (
  id             integer primary key default 1 check (id = 1),
  rangos         jsonb not null check (jsonb_typeof(rangos) = 'object' and octet_length(rangos::text) <= 5000),
  actualizado_en timestamptz not null default now()
);

alter table public.rangos_natacion enable row level security;
revoke all on public.rangos_natacion from anon;
grant select, insert, update, delete on public.rangos_natacion to authenticated;
create policy solo_entrenador on public.rangos_natacion for all to authenticated
  using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()));
