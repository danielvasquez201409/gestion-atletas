-- -----------------------------------------------------------------------------
-- test_atleta: tests de rendimiento y técnicos de cada atleta, con fecha.
--   css               400 m y 200 m de natación → CSS (s/100 m), actualiza el ritmo umbral de natación
--   ftp               potencia media de 20 min → FTP (95 %), actualiza el FTP
--   5k                tiempo de 5 km de trote → ritmo medio (s/km)
--   tecnico_natacion  anotaciones de técnica
--   bikefit           posición de pedaleo y bikefit
--   tecnico_trote     anotaciones de técnica
-- medida_id apunta al umbral que creó el test (css y ftp), para borrarlo con el test.
-- -----------------------------------------------------------------------------
create table public.test_atleta (
  id           uuid primary key default gen_random_uuid(),
  atleta_id    uuid not null references public.atleta (id) on delete cascade,
  tipo         text not null check (tipo in ('css', 'ftp', '5k', 'tecnico_natacion', 'bikefit', 'tecnico_trote')),
  fecha        date not null default privado.hoy_colombia(),
  tiempo_400   integer check (tiempo_400 > 0),     -- segundos
  tiempo_200   integer check (tiempo_200 > 0),     -- segundos
  potencia_20  integer check (potencia_20 > 0),    -- vatios
  tiempo_5k    integer check (tiempo_5k > 0),      -- segundos
  resultado    numeric(8, 2) check (resultado > 0), -- css s/100 m, ftp W, 5k s/km
  notas        text check (char_length(notas) <= 4000),
  medida_id    uuid references public.medida_atleta (id) on delete set null,
  creado_en    timestamptz not null default now(),
  constraint test_atleta_datos_por_tipo check (
    case tipo
      when 'css' then tiempo_400 is not null and tiempo_200 is not null and resultado is not null
      when 'ftp' then potencia_20 is not null and resultado is not null
      when '5k' then tiempo_5k is not null and resultado is not null
      else notas is not null and btrim(notas) <> ''
    end
  )
);

create index test_atleta_consulta_idx on public.test_atleta (atleta_id, tipo, fecha desc);

alter table public.test_atleta enable row level security;
revoke all on public.test_atleta from anon;
grant select, insert, update, delete on public.test_atleta to authenticated;
create policy solo_entrenador on public.test_atleta for all to authenticated
  using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()));
