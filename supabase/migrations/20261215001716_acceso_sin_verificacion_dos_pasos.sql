-- =============================================================================
-- Paso 3 · Ingreso solo con correo y contraseña
-- Decisión del entrenador (15 dic 2026): se quita la verificación en dos pasos.
-- Las reglas ya no exigen el nivel aal2; siguen exigiendo sesión iniciada y que
-- el usuario esté registrado en privado.entrenador.
-- Para volver a exigir la verificación en dos pasos, restaurar la condición
-- (auth.jwt() ->> 'aal') = 'aal2' en esta función.
-- =============================================================================

create or replace function privado.es_entrenador()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from privado.entrenador e where e.user_id = (select auth.uid())
  );
$$;
