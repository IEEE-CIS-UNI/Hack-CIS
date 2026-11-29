-- 053 · /revision: revisión de los proyectos entregados.
--
-- Cada track tiene un modo: «jurado» (la cuenta del sponsor puntúa de apoyo y elige 5 finalistas) o «internos»
-- (2 revisores por proyecto, promedio; si difieren en más de 15 puntos, un tercero y se promedian los dos más cercanos;
-- pasan los 5 mejores; desempate: prototipo y luego viabilidad). La organización (sorteo_admins) ve y administra todo.
-- Se puntúa desde el cierre de la entrega. Idempotente.

create table if not exists public.revision_config (
  id boolean primary key default true check (id),
  abre timestamptz not null default timestamptz '2026-12-02 16:00:00-05',
  cierra timestamptz not null default timestamptz '2026-12-04 23:59:59-05'
);
insert into public.revision_config default values on conflict do nothing;

create table if not exists public.revision_tracks (
  track_slug text primary key references public.tracks(slug) on update cascade,
  modo text not null check (modo in ('jurado', 'internos'))
);
insert into public.revision_tracks (track_slug, modo)
  select slug, case when slug = 'fintech' then 'jurado' else 'internos' end from public.tracks where revealed
  on conflict do nothing;

create table if not exists public.revision_cuentas (
  email text primary key check (email = lower(email)),
  nombre text not null,
  rol text not null check (rol in ('jurado', 'interno')),
  track_slug text references public.tracks(slug) on update cascade,
  check ((rol = 'jurado') = (track_slug is not null))
);

create table if not exists public.revision_asignaciones (
  team_id uuid not null references public.hack_teams(id) on delete cascade,
  email text not null references public.revision_cuentas(email) on update cascade on delete cascade,
  conflicto boolean not null default false,
  primary key (team_id, email)
);

create table if not exists public.revision_puntajes (
  team_id uuid not null references public.hack_teams(id) on delete cascade,
  email text not null references public.revision_cuentas(email) on update cascade on delete cascade,
  reto int not null check (reto between 0 and 20),
  prototipo int not null check (prototipo between 0 and 25),
  agentes int not null check (agentes between 0 and 20),
  viabilidad int not null check (viabilidad between 0 and 20),
  presentacion int not null check (presentacion between 0 and 15),
  comentario text not null default '' check (char_length(comentario) <= 1500),
  actualizado timestamptz not null default now(),
  primary key (team_id, email)
);

create table if not exists public.revision_elegidos (
  team_id uuid primary key references public.hack_teams(id) on delete cascade,
  email text not null,
  creado timestamptz not null default now()
);

alter table public.revision_config enable row level security;
alter table public.revision_tracks enable row level security;
alter table public.revision_cuentas enable row level security;
alter table public.revision_asignaciones enable row level security;
alter table public.revision_puntajes enable row level security;
alter table public.revision_elegidos enable row level security;
revoke all on public.revision_config, public.revision_tracks, public.revision_cuentas, public.revision_asignaciones,
  public.revision_puntajes, public.revision_elegidos from public, anon, authenticated;

create or replace function public._revision_yo() returns public.revision_cuentas
language sql stable security definer set search_path = public, auth as $$
  select c from public.revision_cuentas c where c.email = lower(coalesce(auth.jwt() ->> 'email', ''))
$$;

-- puntaje del proyecto según los revisores internos (null hasta tener 2, o 3 si los dos primeros difieren más de 15)
create or replace function public._revision_resultado(p_team uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t int[]; pr numeric[]; vi numeric[]; n int; a int := 1; b int := 2;
begin
  select array_agg(x.total order by x.total), array_agg(x.prototipo::numeric order by x.total), array_agg(x.viabilidad::numeric order by x.total)
    into t, pr, vi
    from (select p.reto + p.prototipo + p.agentes + p.viabilidad + p.presentacion total, p.prototipo, p.viabilidad
          from public.revision_puntajes p join public.revision_cuentas c on c.email = p.email and c.rol = 'interno'
          where p.team_id = p_team) x;
  n := coalesce(array_length(t, 1), 0);
  if n < 2 then return jsonb_build_object('n', n, 'total', null, 'falta_tercero', false); end if;
  if n = 2 and t[2] - t[1] > 15 then return jsonb_build_object('n', n, 'total', null, 'falta_tercero', true); end if;
  -- con 3 o más (ordenados), los dos más cercanos son dos vecinos
  for i in 2 .. n - 1 loop
    if t[i + 1] - t[i] < t[b] - t[a] then a := i; b := i + 1; end if;
  end loop;
  return jsonb_build_object('n', n, 'falta_tercero', false, 'total', (t[a] + t[b]) / 2.0,
    'prototipo', (pr[a] + pr[b]) / 2.0, 'viabilidad', (vi[a] + vi[b]) / 2.0);
end $$;

create or replace function public.revision_ver() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare yo public.revision_cuentas := public._revision_yo(); admin boolean := coalesce(public._sorteo_es_admin(), false); cfg public.revision_config;
begin
  if not admin and yo.email is null then raise exception 'no_revisor'; end if;
  select * into cfg from public.revision_config;
  return jsonb_build_object(
    'rol', case when admin then 'organizacion' else yo.rol end,
    'nombre', case when admin then 'Organización' else yo.nombre end,
    'track', yo.track_slug, 'abre', cfg.abre, 'cierra', cfg.cierra,
    'abierta', now() between cfg.abre and cfg.cierra,
    'tracks', (select jsonb_agg(jsonb_build_object('slug', t.slug, 'nombre', t.name, 'modo', r.modo) order by t.position)
               from public.revision_tracks r join public.tracks t on t.slug = r.track_slug),
    'cuentas', case when admin then coalesce((select jsonb_agg(jsonb_build_object('email', c.email, 'nombre', c.nombre, 'rol', c.rol, 'track', c.track_slug,
        'asignados', (select count(*) from public.revision_asignaciones a where a.email = c.email and not a.conflicto),
        'puntuados', (select count(*) from public.revision_puntajes p where p.email = c.email)) order by c.rol, c.nombre)
      from public.revision_cuentas c), '[]'::jsonb) end,
    'equipos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', h.id, 'nombre', h.name, 'track', h.track_slug,
        'repo', h.repo_url, 'video', h.video_url, 'laminas', h.slides_url, 'idea', h.idea,
        'demo', h.demo_url, 'demo_usuario', h.demo_usuario, 'demo_clave', h.demo_clave,
        'integrantes', (select jsonb_agg(jsonb_build_object('nombre', coalesce(p.display_name, p.name), 'universidad', i.short_name) order by m.joined_at)
                        from public.hack_team_members m join public.people p on p.id = m.person_id
                        left join public.institutions i on i.id = p.institution_id where m.team_id = h.id),
        'elegido', exists (select 1 from public.revision_elegidos e where e.team_id = h.id),
        'conflicto', coalesce((select a.conflicto from public.revision_asignaciones a where a.team_id = h.id and a.email = yo.email), false),
        'mio', (select to_jsonb(p) - 'team_id' - 'email' from public.revision_puntajes p where p.team_id = h.id and p.email = yo.email),
        -- las notas ajenas solo las ve la organización, para que nadie puntúe mirando a otro
        'resultado', case when admin then public._revision_resultado(h.id) end,
        'asignados', case when admin then coalesce((select jsonb_agg(jsonb_build_object('email', c.email, 'nombre', c.nombre, 'rol', c.rol,
              'conflicto', coalesce(a.conflicto, false),
              'total', p.reto + p.prototipo + p.agentes + p.viabilidad + p.presentacion, 'comentario', p.comentario) order by c.nombre)
            from public.revision_cuentas c
            left join public.revision_asignaciones a on a.email = c.email and a.team_id = h.id
            left join public.revision_puntajes p on p.email = c.email and p.team_id = h.id
            where a.team_id is not null or p.team_id is not null), '[]'::jsonb) end
      ) order by h.name)
      from public.hack_teams h join public.revision_tracks r on r.track_slug = h.track_slug
      where coalesce(h.repo_url, h.video_url, h.slides_url) is not null
        and (admin
          or (yo.rol = 'jurado' and h.track_slug = yo.track_slug and r.modo = 'jurado')
          or (yo.rol = 'interno' and r.modo = 'internos' and exists (select 1 from public.revision_asignaciones a where a.team_id = h.id and a.email = yo.email)))
    ), '[]'::jsonb));
end $$;

-- ¿quien está conectado puede calificar este equipo ahora? Lanza el motivo si no.
create or replace function public._revision_exige(p_team uuid) returns public.revision_cuentas
language plpgsql stable security definer set search_path = public, auth as $$
declare yo public.revision_cuentas := public._revision_yo(); h public.hack_teams; m text;
begin
  if yo.email is null then raise exception 'no_revisor'; end if;
  if not exists (select 1 from public.revision_config where now() between abre and cierra) then raise exception 'revision_cerrada'; end if;
  select * into h from public.hack_teams where id = p_team and coalesce(repo_url, video_url, slides_url) is not null;
  select modo into m from public.revision_tracks where track_slug = h.track_slug;
  if h.id is null or m is null
     or (yo.rol = 'jurado' and (m <> 'jurado' or h.track_slug <> yo.track_slug))
     or (yo.rol = 'interno' and (m <> 'internos' or not exists (select 1 from public.revision_asignaciones a where a.team_id = p_team and a.email = yo.email)))
  then raise exception 'no_asignado'; end if;
  return yo;
end $$;

create or replace function public.revision_puntuar(p_team uuid, p_reto int, p_prototipo int, p_agentes int, p_viabilidad int, p_presentacion int, p_comentario text default '')
returns jsonb language plpgsql security definer set search_path = public, auth as $$
declare yo public.revision_cuentas := public._revision_exige(p_team);
begin
  perform pg_advisory_xact_lock(hashtext('revision:' || p_team::text || ':' || yo.email));   -- una acción a la vez por cuenta y equipo
  if exists (select 1 from public.revision_asignaciones where team_id = p_team and email = yo.email and conflicto) then raise exception 'con_conflicto'; end if;
  insert into public.revision_puntajes (team_id, email, reto, prototipo, agentes, viabilidad, presentacion, comentario)
  values (p_team, yo.email, p_reto, p_prototipo, p_agentes, p_viabilidad, p_presentacion, btrim(coalesce(p_comentario, '')))
  on conflict (team_id, email) do update set reto = excluded.reto, prototipo = excluded.prototipo, agentes = excluded.agentes,
    viabilidad = excluded.viabilidad, presentacion = excluded.presentacion, comentario = excluded.comentario, actualizado = now();
  return jsonb_build_object('ok', true);
end $$;

-- completa hasta 2 revisores internos sin conflicto en un proyecto, dando cada lugar a quien menos carga tenga.
-- Devuelve cuántos agregó; si no queda nadie disponible, agrega los que pueda.
create or replace function public._revision_completar(p_team uuid) returns int
language plpgsql security definer set search_path = public as $$
declare quien text; nuevas int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('revision:repartir'));
  while (select count(*) from public.revision_asignaciones a join public.revision_cuentas c on c.email = a.email and c.rol = 'interno'
         where a.team_id = p_team and not a.conflicto) < 2 loop
    select c.email into quien from public.revision_cuentas c
      where c.rol = 'interno' and not exists (select 1 from public.revision_asignaciones a where a.team_id = p_team and a.email = c.email)
      order by (select count(*) from public.revision_asignaciones a where a.email = c.email and not a.conflicto), random() limit 1;
    exit when quien is null;
    insert into public.revision_asignaciones (team_id, email) values (p_team, quien);
    nuevas := nuevas + 1;
  end loop;
  return nuevas;
end $$;

-- declarar (o retirar) un conflicto de interés: borra la nota propia y la elección como finalista hecha por esa cuenta
create or replace function public.revision_conflicto(p_team uuid, p_si boolean) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare yo public.revision_cuentas := public._revision_exige(p_team);
begin
  perform pg_advisory_xact_lock(hashtext('revision:' || p_team::text || ':' || yo.email));   -- una acción a la vez por cuenta y equipo
  insert into public.revision_asignaciones (team_id, email, conflicto) values (p_team, yo.email, p_si)
    on conflict (team_id, email) do update set conflicto = excluded.conflicto;
  if p_si then
    delete from public.revision_puntajes where team_id = p_team and email = yo.email;
    delete from public.revision_elegidos where team_id = p_team and email = yo.email;
    if yo.rol = 'interno' then perform public._revision_completar(p_team); end if;   -- entra otra persona en su lugar
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.revision_elegir(p_team uuid, p_si boolean) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare yo public.revision_cuentas := public._revision_exige(p_team); tr text;
begin
  perform pg_advisory_xact_lock(hashtext('revision:' || p_team::text || ':' || yo.email));   -- una acción a la vez por cuenta y equipo
  if yo.rol <> 'jurado' then raise exception 'no_asignado'; end if;
  select track_slug into tr from public.hack_teams where id = p_team;
  perform pg_advisory_xact_lock(hashtext('revision:' || tr));
  if not p_si then delete from public.revision_elegidos where team_id = p_team; return jsonb_build_object('ok', true); end if;
  if exists (select 1 from public.revision_asignaciones where team_id = p_team and email = yo.email and conflicto) then raise exception 'con_conflicto'; end if;
  if (select count(*) from public.revision_elegidos e join public.hack_teams h on h.id = e.team_id where h.track_slug = tr and e.team_id <> p_team) >= 5
    then raise exception 'ya_son_cinco'; end if;
  insert into public.revision_elegidos (team_id, email) values (p_team, yo.email) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.revision_modo(p_track text, p_modo text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
begin
  if not coalesce(public._sorteo_es_admin(), false) then raise exception 'no_admin'; end if;
  update public.revision_tracks set modo = p_modo where track_slug = p_track;
  return jsonb_build_object('ok', true);
end $$;

-- completa hasta 2 revisores internos por proyecto entregado, dando cada uno a quien menos carga tenga.
-- No quita asignaciones ni repite a quien declaró conflicto.
create or replace function public.revision_repartir() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare h record; nuevas int := 0; faltan int := 0;
begin
  if not coalesce(public._sorteo_es_admin(), false) then raise exception 'no_admin'; end if;
  perform pg_advisory_xact_lock(hashtext('revision:repartir'));
  for h in select t.id from public.hack_teams t join public.revision_tracks r on r.track_slug = t.track_slug and r.modo = 'internos'
           where coalesce(t.repo_url, t.video_url, t.slides_url) is not null order by random() loop
    nuevas := nuevas + public._revision_completar(h.id);
    if (select count(*) from public.revision_asignaciones a join public.revision_cuentas c on c.email = a.email and c.rol = 'interno'
        where a.team_id = h.id and not a.conflicto) < 2 then faltan := faltan + 1; end if;
  end loop;
  return jsonb_build_object('ok', true, 'nuevas', nuevas, 'sin_completar', faltan);
end $$;

-- asignar a mano (tercer revisor o reemplazo)
create or replace function public.revision_asignar(p_team uuid, p_email text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
begin
  if not coalesce(public._sorteo_es_admin(), false) then raise exception 'no_admin'; end if;
  if not exists (select 1 from public.revision_cuentas where email = lower(p_email) and rol = 'interno') then raise exception 'no_revisor'; end if;
  insert into public.revision_asignaciones (team_id, email) values (p_team, lower(p_email)) on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

revoke all on function public._revision_yo(), public._revision_resultado(uuid), public._revision_exige(uuid), public._revision_completar(uuid) from public, anon, authenticated;
revoke all on function public.revision_ver(), public.revision_puntuar(uuid, int, int, int, int, int, text), public.revision_conflicto(uuid, boolean),
  public.revision_elegir(uuid, boolean), public.revision_modo(text, text), public.revision_repartir(), public.revision_asignar(uuid, text) from public, anon;
grant execute on function public.revision_ver(), public.revision_puntuar(uuid, int, int, int, int, int, text), public.revision_conflicto(uuid, boolean),
  public.revision_elegir(uuid, boolean), public.revision_modo(text, text), public.revision_repartir(), public.revision_asignar(uuid, text) to authenticated;
