-- =============================================================================
-- Tests y cuadrantes (Quadrant Analysis de Coggan)
-- El .fit se analiza en el navegador y no se guarda; aquí van el largo de biela del
-- atleta y el resultado de cada análisis (con la imagen del gráfico en Storage).
-- =============================================================================

-- Largo de biela del atleta, en mm.
alter table public.atleta
  add column biela_mm numeric(4, 1) check (biela_mm between 140 and 200);

-- Test de FTP: además de los 20 min, puede venir de una rampa o escribirse a mano.
alter table public.test_atleta
  add column protocolo_ftp text check (protocolo_ftp in ('20min', 'rampa', 'manual'));

alter table public.test_atleta drop constraint test_atleta_datos_por_tipo;
alter table public.test_atleta add constraint test_atleta_datos_por_tipo check (
  case tipo
    when 'css' then tiempo_400 is not null and tiempo_200 is not null and resultado is not null
    when 'ftp' then resultado is not null and (potencia_20 is not null or coalesce(protocolo_ftp in ('rampa', 'manual'), false))
    when '5k' then tiempo_5k is not null and resultado is not null
    else notas is not null and btrim(notas) <> ''
  end
);

create table public.analisis_cuadrantes (
  id                  uuid primary key default gen_random_uuid(),
  atleta_id           uuid not null references public.atleta (id) on delete cascade,
  fecha               date not null,
  tipo                text not null check (tipo in ('test', 'carrera', 'entrenamiento')),
  protocolo           text check (protocolo in ('20min', 'rampa', 'manual')),
  ftp                 integer not null check (ftp between 50 and 700),
  cadencia_umbral     numeric(5, 1) not null check (cadencia_umbral between 30 and 150),
  biela_mm            numeric(4, 1) not null check (biela_mm between 140 and 200),
  inicio_s            integer not null check (inicio_s >= 0),
  fin_s               integer not null,
  potencia_media      numeric(6, 1) check (potencia_media >= 0),
  segundos_pedaleando integer not null check (segundos_pedaleando > 0),
  q1                  numeric(4, 1) not null check (q1 between 0 and 100),
  q2                  numeric(4, 1) not null check (q2 between 0 and 100),
  q3                  numeric(4, 1) not null check (q3 between 0 and 100),
  q4                  numeric(4, 1) not null check (q4 between 0 and 100),
  -- Solo en el test de 20 min: ¿hubo un esfuerzo máximo de 5 min antes?
  esfuerzo_5min       boolean,
  -- Carreras y entrenamientos: el test que dio el FTP y la cadencia de umbral.
  referencia_id       uuid references public.analisis_cuadrantes (id) on delete set null,
  -- Test de FTP registrado en "Tests" a partir de este análisis.
  test_id             uuid references public.test_atleta (id) on delete set null,
  imagen              text,
  notas               text check (char_length(notas) <= 4000),
  creado_en           timestamptz not null default now(),
  constraint analisis_cuadrantes_tramo check (fin_s > inicio_s),
  constraint analisis_cuadrantes_protocolo check ((tipo = 'test') = (protocolo is not null)),
  constraint analisis_cuadrantes_esfuerzo check (esfuerzo_5min is null or protocolo = '20min'),
  constraint analisis_cuadrantes_imagen check (imagen is null or imagen = atleta_id::text || '/' || id::text || '/cuadrantes.png')
);

create index analisis_cuadrantes_atleta_idx on public.analisis_cuadrantes (atleta_id, fecha desc);

alter table public.analisis_cuadrantes enable row level security;
revoke all on public.analisis_cuadrantes from anon;
grant select, insert, update, delete on public.analisis_cuadrantes to authenticated;
create policy solo_entrenador on public.analisis_cuadrantes for all to authenticated
  using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()));

-- La imagen del gráfico va en PNG, en el mismo espacio privado de los análisis de video.
update storage.buckets
  set allowed_mime_types = array['image/jpeg', 'image/png']
  where id = 'analisis';
