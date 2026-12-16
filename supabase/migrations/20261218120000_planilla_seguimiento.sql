-- =============================================================================
-- Planilla de seguimiento (Google Sheets) → control semanal
--
-- Un script de Google en la planilla llama a public.planilla_marcar cada vez que
-- el entrenador escribe o borra una casilla de "retro" (→ analizada) o "plan"
-- (→ planeada). La llamada llega sin sesión (rol anon) y se autoriza con una
-- clave secreta: en la base solo se guarda su huella sha256.
-- El entrenador genera la clave desde la app (Semana → Conectar planilla).
-- =============================================================================

create table privado.planilla (
  id          integer primary key default 1 check (id = 1),  -- una sola fila
  clave_hash  text not null,
  creada_en   timestamptz not null default now(),
  ultimo_uso  timestamptz
);

-- Quita tildes y espacios de más, en minúsculas: "  José  Peña" → "jose pena".
create or replace function privado.normalizar_nombre(p_texto text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(
    lower(translate(coalesce(p_texto, ''), 'áéíóúüñÁÉÍÓÚÜÑàèìòùÀÈÌÒÙ', 'aeiouunaeiouunaeiouaeiou')),
    '\s+', ' ', 'g'));
$$;

-- Fecha a la que se refiere el valor de la casilla:
--   "16"          → el último día 16 que no sea futuro (este mes o los anteriores)
--   "2026-12-16"  → esa fecha
--   otro texto    → hoy (por ejemplo "VIDEO")
create or replace function privado.fecha_de_casilla(p_valor text, p_hoy date)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(p_valor, ''));
  v_dia   integer;
  v_mes   date;
begin
  if v_texto ~ '^\d{1,2}$' then
    v_dia := v_texto::integer;
    if v_dia < 1 or v_dia > 31 then
      return null;
    end if;
    -- Busca hacia atrás el primer mes que tenga ese día sin pasarse de hoy.
    for k in 0..12 loop
      v_mes := (date_trunc('month', p_hoy) - make_interval(months => k))::date;
      if v_dia <= extract(day from (v_mes + interval '1 month' - interval '1 day'))::integer
         and make_date(extract(year from v_mes)::integer, extract(month from v_mes)::integer, v_dia) <= p_hoy then
        return make_date(extract(year from v_mes)::integer, extract(month from v_mes)::integer, v_dia);
      end if;
    end loop;
    return null;
  elsif v_texto ~ '^\d{4}-\d{2}-\d{2}' then
    begin
      return left(v_texto, 10)::date;
    exception when others then
      return null;
    end;
  end if;
  return p_hoy;
end;
$$;

-- Marca o desmarca una semana desde la planilla.
-- Devuelve 'ok' o el motivo por el que no se marcó, para que el script lo anote en la casilla:
--   clave, campo, valor, sin_atleta, varios_atletas, sin_semana
create or replace function public.planilla_marcar(
  p_clave  text,
  p_nombre text,
  p_campo  text,
  p_valor  text,
  p_marcar boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hoy      date := privado.hoy_colombia();
  v_fecha    date;
  v_semana   date;
  v_nombre   text := privado.normalizar_nombre(p_nombre);
  v_palabras text[];
  v_atletas  uuid[];
  v_atleta   uuid;
  v_estado   text;
  v_fila     uuid;
begin
  if p_clave is null or not exists (
    select 1 from privado.planilla
    where clave_hash = encode(sha256(convert_to(p_clave, 'UTF8')), 'hex')
  ) then
    return 'clave';
  end if;

  if lower(btrim(coalesce(p_campo, ''))) not in ('retro', 'plan') then
    return 'campo';
  end if;

  v_fecha := privado.fecha_de_casilla(p_valor, v_hoy);
  if v_fecha is null then
    return 'valor';
  end if;
  v_semana := v_fecha - (extract(isodow from v_fecha)::integer - 1);

  -- Atleta: primero el nombre exacto; si no, uno solo cuyo nombre tenga palabras
  -- que empiecen por cada palabra de la planilla ("caro M" → "Carolina Montoya").
  if v_nombre = '' then
    return 'sin_atleta';
  end if;
  select array_agg(a.id) into v_atletas
  from public.atleta a
  where a.estado <> 'inactivo' and privado.normalizar_nombre(a.nombre) = v_nombre;

  if coalesce(array_length(v_atletas, 1), 0) = 0 then
    v_palabras := string_to_array(v_nombre, ' ');
    select array_agg(a.id) into v_atletas
    from public.atleta a
    where a.estado <> 'inactivo'
      and not exists (
        select 1 from unnest(v_palabras) as p(palabra)
        where not exists (
          select 1
          from unnest(string_to_array(privado.normalizar_nombre(a.nombre), ' ')) as n(palabra)
          where starts_with(n.palabra, p.palabra)
        )
      );
  end if;

  if coalesce(array_length(v_atletas, 1), 0) = 0 then
    return 'sin_atleta';
  elsif array_length(v_atletas, 1) > 1 then
    return 'varios_atletas';
  end if;
  v_atleta := v_atletas[1];

  select id into v_fila from public.semana_control where atleta_id = v_atleta and semana_inicio = v_semana;
  if v_fila is null then
    -- La fila de la semana en curso se crea al abrir la app; si aún no existe, se crea aquí
    -- (solo para un atleta activo). Para otras semanas sin fila no se inventa nada.
    select estado into v_estado from public.atleta where id = v_atleta;
    if v_estado = 'activo' and v_semana = v_hoy - (extract(isodow from v_hoy)::integer - 1) then
      insert into public.semana_control (atleta_id, semana_inicio)
      values (v_atleta, v_semana)
      on conflict (atleta_id, semana_inicio) do nothing;
      select id into v_fila from public.semana_control where atleta_id = v_atleta and semana_inicio = v_semana;
    else
      return 'sin_semana';
    end if;
  end if;

  if lower(btrim(p_campo)) = 'retro' then
    update public.semana_control
    set analizada = p_marcar, fecha_analisis = case when p_marcar then v_fecha end
    where id = v_fila;
  else
    update public.semana_control
    set planeada = p_marcar, fecha_plan = case when p_marcar then v_fecha end
    where id = v_fila;
  end if;

  update privado.planilla set ultimo_uso = now();
  return 'ok';
end;
$$;

-- Guarda la huella de una clave nueva (la anterior deja de servir). Solo el entrenador.
create or replace function public.guardar_clave_planilla(p_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not privado.es_entrenador() then
    raise exception 'Solo el entrenador' using errcode = '42501';
  end if;
  if p_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Huella inválida';
  end if;
  insert into privado.planilla (id, clave_hash) values (1, p_hash)
  on conflict (id) do update set clave_hash = excluded.clave_hash, creada_en = now(), ultimo_uso = null;
end;
$$;

-- Estado de la conexión para la pantalla de la app. Solo el entrenador.
create or replace function public.estado_planilla()
returns table (creada_en timestamptz, ultimo_uso timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.creada_en, p.ultimo_uso from privado.planilla p where privado.es_entrenador();
$$;

revoke all on function public.planilla_marcar(text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.guardar_clave_planilla(text) from public, anon, authenticated;
revoke all on function public.estado_planilla() from public, anon, authenticated;
grant execute on function public.planilla_marcar(text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.guardar_clave_planilla(text) to authenticated;
grant execute on function public.estado_planilla() to authenticated;
