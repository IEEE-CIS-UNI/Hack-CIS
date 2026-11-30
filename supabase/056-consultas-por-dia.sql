-- 056 · Consultas: el límite pasa de «5 abiertas» a 5 consultas nuevas por equipo y por día (hora de Lima).
-- Seguir la conversación de una consulta abierta no cuenta. Idempotente.

create or replace function public.consulta_crear(p_titulo text, p_texto text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare per public.people; t public.hack_teams; cid bigint; titulo_ text := btrim(coalesce(p_titulo, '')); texto_ text := btrim(coalesce(p_texto, ''));
begin
  per := public._yo();
  if per.id is null then raise exception 'sin_perfil'; end if;
  select * into t from public.hack_teams where id = public._equipo_de(per.id) for update;
  if not found then raise exception 'sin_equipo'; end if;
  if t.track_slug is null then raise exception 'sin_track'; end if;
  if char_length(titulo_) not between 4 and 120 then raise exception 'titulo_invalido'; end if;
  if char_length(texto_) not between 5 and 2000 then raise exception 'texto_invalido'; end if;
  if (select count(*) from public.consultas where team_id = t.id
        and (creado at time zone 'America/Lima')::date = (now() at time zone 'America/Lima')::date) >= 5 then raise exception 'demasiadas'; end if;
  insert into public.consultas (team_id, track_slug, titulo) values (t.id, t.track_slug, titulo_) returning id into cid;
  insert into public.consulta_mensajes (consulta_id, de, autor, texto)
    values (cid, 'equipo', split_part(btrim(coalesce(per.display_name, per.name)), ' ', 1), texto_);
  return jsonb_build_object('ok', true, 'id', cid);
end $$;
