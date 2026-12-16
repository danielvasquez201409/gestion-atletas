-- Supabase (pg_safeupdate) rechaza un UPDATE sin WHERE: el registro del último uso
-- hacía fallar toda la llamada desde la planilla. Misma función, con where id = 1.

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

  update privado.planilla set ultimo_uso = now() where id = 1;
  return 'ok';
end;
$$;
