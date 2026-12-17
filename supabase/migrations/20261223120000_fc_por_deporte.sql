-- =============================================================================
-- FC máxima y FC umbral por deporte (bici y trote): el corazón de algunos atletas
-- responde distinto en cada uno. Los valores que ya había se copian a los dos
-- deportes con su misma fecha (el entrenador corrige el que no corresponda) y
-- desaparecen los tipos generales.
-- =============================================================================

alter table public.medida_atleta drop constraint medida_atleta_tipo_check;

insert into public.medida_atleta (atleta_id, tipo, valor, fecha, creado_en)
select m.atleta_id, m.tipo || d.deporte, m.valor, m.fecha, m.creado_en
from public.medida_atleta m
cross join (values ('_bici'), ('_trote')) as d (deporte)
where m.tipo in ('fc_max', 'fc_umbral');

delete from public.medida_atleta where tipo in ('fc_max', 'fc_umbral');

alter table public.medida_atleta add constraint medida_atleta_tipo_check check (tipo in (
  'peso',                   -- kg
  'estatura',               -- cm
  'ftp',                    -- vatios
  'ritmo_umbral_carrera',   -- segundos por km
  'ritmo_umbral_natacion',  -- segundos por 100 m
  'fc_max_bici',            -- pulsaciones por minuto
  'fc_umbral_bici',
  'fc_max_trote',
  'fc_umbral_trote'
));
