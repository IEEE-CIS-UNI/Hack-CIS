-- 055 · Consultas: cualquier integrante del equipo (no solo la persona líder) puede preguntar, responder y marcar
-- como resuelta. Se mantiene el máximo de 5 consultas abiertas por equipo. Idempotente.

create or replace function public._consulta_papel(c public.consultas) returns text
language sql stable security definer set search_path = public, auth as $$
  select case
    when public._sorteo_es_admin() then 'organizacion'
    when public._consulta_responsable() = c.track_slug then 'track'
    when public._equipo_de((public._yo()).id) = c.team_id then 'equipo'
  end
$$;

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
  if (select count(*) from public.consultas where team_id = t.id and resuelta_en is null) >= 5 then raise exception 'demasiadas'; end if;
  insert into public.consultas (team_id, track_slug, titulo) values (t.id, t.track_slug, titulo_) returning id into cid;
  insert into public.consulta_mensajes (consulta_id, de, autor, texto)
    values (cid, 'equipo', split_part(btrim(coalesce(per.display_name, per.name)), ' ', 1), texto_);
  return jsonb_build_object('ok', true, 'id', cid);
end $$;

create or replace function public.consultas_ver() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare resp text := public._consulta_responsable(); admin boolean := public._sorteo_es_admin(); per public.people; tm uuid; t public.hack_teams; rol text;
begin
  if auth.uid() is null then raise exception 'sin_sesion'; end if;
  if admin then rol := 'organizacion';
  elsif resp is not null then rol := 'responsable';
  else
    per := public._yo();
    if per.id is not null then tm := public._equipo_de(per.id); end if;
    if tm is null then return jsonb_build_object('rol', 'sin_equipo', 'consultas', '[]'::jsonb); end if;
    select * into t from public.hack_teams where id = tm;
    rol := case when t.leader_id = per.id then 'lider' else 'integrante' end;
  end if;
  return jsonb_build_object('rol', rol,
    'equipo', t.name,
    'track', (select name from public.tracks where slug = coalesce(resp, t.track_slug)),
    'puede_crear', rol in ('lider', 'integrante') and t.track_slug is not null,
    'consultas', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'titulo', c.titulo, 'equipo', h.name, 'track', k.name, 'creado', c.creado, 'resuelta', c.resuelta_en,
          'espera', case when (select m.de from public.consulta_mensajes m where m.consulta_id = c.id order by m.id desc limit 1) = 'equipo' then 'respuesta' else 'equipo' end,
          'mensajes', (select jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'autor', m.autor, 'texto', m.texto, 'creado', m.creado) order by m.id)
                       from public.consulta_mensajes m where m.consulta_id = c.id))
        order by c.actualizado desc)
      from public.consultas c join public.hack_teams h on h.id = c.team_id join public.tracks k on k.slug = c.track_slug
      where (admin or c.resuelta_en is null) and (admin or (resp is not null and c.track_slug = resp) or (resp is null and not admin and c.team_id = tm))
    ), '[]'::jsonb));
end $$;
