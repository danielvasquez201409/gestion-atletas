-- =============================================================================
-- Análisis de video de trote
-- Se guarda como test 'tecnico_trote' con las mismas columnas analisis y fotos que
-- el de bici (migración 20261219120000_analisis_bici). Aquí solo van los rangos de
-- referencia del trote, editables por el entrenador (una sola fila).
-- =============================================================================

create table public.rangos_trote (
  id             integer primary key default 1 check (id = 1),
  rangos         jsonb not null check (jsonb_typeof(rangos) = 'object' and octet_length(rangos::text) <= 5000),
  actualizado_en timestamptz not null default now()
);

alter table public.rangos_trote enable row level security;
revoke all on public.rangos_trote from anon;
grant select, insert, update, delete on public.rangos_trote to authenticated;
create policy solo_entrenador on public.rangos_trote for all to authenticated
  using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()));
