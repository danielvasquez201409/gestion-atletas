-- =============================================================================
-- Análisis de video de bici (bikefit)
--
-- El video se analiza en el navegador y nunca se sube. Se guarda:
--   · en test_atleta (tipo 'bikefit'): el resumen del análisis (columna analisis)
--     y las rutas de hasta 3 fotos fijas (columna fotos);
--   · las fotos, en el espacio privado de Storage "analisis";
--   · los rangos de referencia, editables por el entrenador, en rangos_bikefit.
-- Nota: las copias diarias (pg_dump de public y privado) guardan el análisis pero
-- no las fotos de Storage.
-- =============================================================================

alter table public.test_atleta
  add column analisis jsonb check (analisis is null or (jsonb_typeof(analisis) = 'object' and octet_length(analisis::text) <= 20000)),
  add column fotos text[] check (fotos is null or cardinality(fotos) <= 3);

-- Rangos de referencia (una sola fila). Si no hay fila, la app usa sus rangos de partida.
create table public.rangos_bikefit (
  id             integer primary key default 1 check (id = 1),
  rangos         jsonb not null check (jsonb_typeof(rangos) = 'object' and octet_length(rangos::text) <= 5000),
  actualizado_en timestamptz not null default now()
);

alter table public.rangos_bikefit enable row level security;
revoke all on public.rangos_bikefit from anon;
grant select, insert, update, delete on public.rangos_bikefit to authenticated;
create policy solo_entrenador on public.rangos_bikefit for all to authenticated
  using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()));

-- Espacio privado para las fotos (máx. 2 MB, solo JPEG). Solo el entrenador las ve.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('analisis', 'analisis', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create policy analisis_solo_entrenador on storage.objects for all to authenticated
  using (bucket_id = 'analisis' and (select privado.es_entrenador()))
  with check (bucket_id = 'analisis' and (select privado.es_entrenador()));
