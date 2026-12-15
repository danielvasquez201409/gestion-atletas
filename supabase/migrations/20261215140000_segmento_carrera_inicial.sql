-- =============================================================================
-- Paso 5 · Primer tramo a pie en duatlón y acuatlón
-- Decisión del entrenador (15 dic 2026):
--   · Duatlón:  carrera_inicial (Running 1), bici (Ciclismo), carrera (Running 2)
--   · Acuatlón: carrera_inicial (Atletismo 1), natacion, carrera (Atletismo 2)
-- Se agrega el valor 'carrera_inicial' a los segmentos permitidos.
-- =============================================================================

alter table public.carrera_segmento
  drop constraint carrera_segmento_segmento_check;

alter table public.carrera_segmento
  add constraint carrera_segmento_segmento_check
  check (segmento in ('carrera_inicial', 'natacion', 't1', 'bici', 't2', 'carrera'));
