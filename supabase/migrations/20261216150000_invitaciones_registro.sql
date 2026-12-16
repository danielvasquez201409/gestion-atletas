-- Invitaciones de registro: el entrenador genera un enlace personal y el atleta llena
-- sus datos sin cuenta. Lo que llena queda "respondida" hasta que el entrenador lo
-- revisa y lo acepta (ahí se crea la ficha).
--
-- Seguridad:
--  - El enlace lleva un token aleatorio de 256 bits; en la base solo se guarda su
--    huella sha256, así que ni con una copia de la base se pueden armar enlaces.
--  - El atleta (rol anon) NO tiene permisos sobre la tabla. Solo puede llamar a dos
--    funciones: ver si su enlace sigue vigente y responder una sola vez.
--  - Todo lo demás (crear, listar, revisar, aceptar) es solo del entrenador (RLS).

create table public.invitacion (
  id            uuid primary key default gen_random_uuid(),
  token_hash    text not null unique,
  nombre        text check (nombre is null or char_length(nombre) <= 120),
  creada_en     timestamptz not null default now(),
  vence_en      timestamptz not null,
  estado        text not null default 'pendiente'
                check (estado in ('pendiente', 'respondida', 'aceptada', 'anulada')),
  respuestas    jsonb check (respuestas is null or octet_length(respuestas::text) <= 20000),
  respondida_en timestamptz,
  atleta_id     uuid references public.atleta (id) on delete set null
);

create index invitacion_estado_idx on public.invitacion (estado, creada_en desc);

alter table public.invitacion enable row level security;

revoke all on public.invitacion from anon;
grant select, insert, update, delete on public.invitacion to authenticated;

create policy solo_entrenador on public.invitacion for all to authenticated
  using ((select privado.es_entrenador())) with check ((select privado.es_entrenador()));

-- ¿El enlace sigue vigente? Devuelve el nombre sugerido, o nada si no sirve.
create function public.invitacion_vigente(p_token text)
returns table (nombre text, vence_en timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select i.nombre, i.vence_en
  from public.invitacion i
  where i.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    and i.estado = 'pendiente'
    and i.vence_en > now();
$$;

-- Guarda las respuestas una sola vez. Devuelve false si el enlace no sirve.
create function public.responder_invitacion(p_token text, p_respuestas jsonb)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  filas integer;
begin
  if p_respuestas is null
     or jsonb_typeof(p_respuestas) <> 'object'
     or octet_length(p_respuestas::text) > 20000 then
    return false;
  end if;

  update public.invitacion
     set estado = 'respondida', respuestas = p_respuestas, respondida_en = now()
   where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
     and estado = 'pendiente'
     and vence_en > now();

  get diagnostics filas = row_count;
  return filas = 1;
end;
$$;

revoke all on function public.invitacion_vigente(text) from public, anon, authenticated;
revoke all on function public.responder_invitacion(text, jsonb) from public, anon, authenticated;
grant execute on function public.invitacion_vigente(text) to anon, authenticated;
grant execute on function public.responder_invitacion(text, jsonb) to anon, authenticated;
