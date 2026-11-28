-- Consultas privadas: el líder de un equipo pregunta y responden los responsables de su track (o la organización).
-- Cada consulta la ven solo ese equipo, los responsables de ese track y la organización. Al marcarla resuelta deja de
-- mostrarse al equipo y a los responsables; la organización conserva el historial.
create table if not exists public.consulta_responsables (
  email text primary key,
  track_slug text not null references public.tracks(slug) on update cascade
);
create table if not exists public.consultas (
  id bigint generated always as identity primary key,
  team_id uuid not null references public.hack_teams(id) on delete cascade,
  track_slug text not null references public.tracks(slug) on update cascade,
  titulo text not null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  resuelta_en timestamptz
);
create table if not exists public.consulta_mensajes (
  id bigint generated always as identity primary key,
  consulta_id bigint not null references public.consultas(id) on delete cascade,
  de text not null check (de in ('equipo', 'track', 'organizacion')),
  autor text not null,
  texto text not null,
  creado timestamptz not null default now()
);
create index if not exists consulta_mensajes_consulta on public.consulta_mensajes (consulta_id);
alter table public.consulta_responsables enable row level security;
alter table public.consultas enable row level security;
alter table public.consulta_mensajes enable row level security;
revoke all on public.consulta_responsables, public.consultas, public.consulta_mensajes from public, anon, authenticated;

-- track del que es responsable quien está conectado (null si no es responsable)
create or replace function public._consulta_responsable() returns text
language sql stable security definer set search_path = public, auth as $$
  select track_slug from public.consulta_responsables where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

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
    'puede_crear', rol = 'lider' and t.track_slug is not null,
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

create or replace function public.consulta_crear(p_titulo text, p_texto text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare per public.people; t public.hack_teams; cid bigint; titulo_ text := btrim(coalesce(p_titulo, '')); texto_ text := btrim(coalesce(p_texto, ''));
begin
  per := public._yo();
  if per.id is null then raise exception 'sin_perfil'; end if;
  select * into t from public.hack_teams where id = public._equipo_de(per.id) for update;
  if not found then raise exception 'sin_equipo'; end if;
  if t.leader_id <> per.id then raise exception 'solo_lider'; end if;
  if t.track_slug is null then raise exception 'sin_track'; end if;
  if char_length(titulo_) not between 4 and 120 then raise exception 'titulo_invalido'; end if;
  if char_length(texto_) not between 5 and 2000 then raise exception 'texto_invalido'; end if;
  if (select count(*) from public.consultas where team_id = t.id and resuelta_en is null) >= 5 then raise exception 'demasiadas'; end if;
  insert into public.consultas (team_id, track_slug, titulo) values (t.id, t.track_slug, titulo_) returning id into cid;
  insert into public.consulta_mensajes (consulta_id, de, autor, texto)
    values (cid, 'equipo', split_part(btrim(coalesce(per.display_name, per.name)), ' ', 1), texto_);
  return jsonb_build_object('ok', true, 'id', cid);
end $$;

-- quién es quien está conectado respecto a una consulta: 'organizacion', 'track', 'equipo' (líder) o null
create or replace function public._consulta_papel(c public.consultas) returns text
language sql stable security definer set search_path = public, auth as $$
  select case
    when public._sorteo_es_admin() then 'organizacion'
    when public._consulta_responsable() = c.track_slug then 'track'
    when exists (select 1 from public.hack_teams h where h.id = c.team_id and h.leader_id = (public._yo()).id) then 'equipo'
  end
$$;

create or replace function public.consulta_responder(p_id bigint, p_texto text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare c public.consultas; papel text; per public.people; autor_ text; texto_ text := btrim(coalesce(p_texto, ''));
begin
  select * into c from public.consultas where id = p_id and resuelta_en is null for update;
  if not found then raise exception 'no_existe'; end if;
  papel := public._consulta_papel(c);
  if papel is null then raise exception 'no_existe'; end if;
  if char_length(texto_) not between 2 and 2000 then raise exception 'texto_invalido'; end if;
  if (select count(*) from public.consulta_mensajes where consulta_id = c.id) >= 100 then raise exception 'demasiadas'; end if;
  if papel = 'organizacion' then autor_ := 'Organización';
  elsif papel = 'track' then autor_ := 'Responsable de ' || coalesce((select sponsor_name from public.tracks where slug = c.track_slug), 'track');
  else per := public._yo(); autor_ := split_part(btrim(coalesce(per.display_name, per.name)), ' ', 1); end if;
  insert into public.consulta_mensajes (consulta_id, de, autor, texto) values (c.id, papel, autor_, texto_);
  update public.consultas set actualizado = now() where id = c.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.consulta_resolver(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare c public.consultas;
begin
  select * into c from public.consultas where id = p_id and resuelta_en is null for update;
  if not found or public._consulta_papel(c) is null then raise exception 'no_existe'; end if;
  update public.consultas set resuelta_en = now() where id = c.id;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._consulta_responsable(), public._consulta_papel(public.consultas) from public, anon, authenticated;
revoke all on function public.consultas_ver(), public.consulta_crear(text, text), public.consulta_responder(bigint, text), public.consulta_resolver(bigint) from public, anon;
grant execute on function public.consultas_ver(), public.consulta_crear(text, text), public.consulta_responder(bigint, text), public.consulta_resolver(bigint) to authenticated;
