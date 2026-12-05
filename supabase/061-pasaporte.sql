-- Pasaporte de stands de la Gran Final (/pasaporte).
--
-- Cualquier asistente (inscrito o invitado) crea su pasaporte con nombre y correo; queda guardado en su celular con una
-- llave (token). Cada stand tiene un QR con un código secreto: al escanearlo, el pasaporte recibe el sello de ese stand.
-- Con todos los sellos de los stands activos, la persona entra sola al sorteo final (sorteo_participantes), aunque no se
-- haya inscrito en la hackathon: en ese caso se crea su ficha en people como invitado de la Gran Final.

create table if not exists public.pasaporte_stands (
  slug text primary key,
  nombre text not null,
  lema text not null default '',
  codigo text not null unique default left(md5(gen_random_uuid()::text), 12),
  activo boolean not null default true,
  orden int not null default 0
);
insert into public.pasaporte_stands (slug, nombre, lema, activo, orden) values
  ('ravn', 'RAVN', 'Sponsor oficial', true, 1),
  ('manantial', 'Manantial', 'Track Educación', true, 2),
  ('millennium', 'Millennium', 'Track Fintech', true, 3),
  ('todostudents', 'ToDoStudents', 'Aliado', true, 4),
  ('cis-uni', 'IEEE CIS UNI', 'Organiza', true, 5),
  ('dsc-uni', 'DSC UNI', 'Organiza', true, 6),
  ('zeia', 'Zeia', 'Track Energía', false, 7),
  ('aws-uni', 'AWS UNI', 'Comunidad', false, 8)
on conflict (slug) do nothing;

create table if not exists public.pasaportes (
  id uuid primary key default gen_random_uuid(),
  token uuid not null unique default gen_random_uuid(),
  numero int generated always as identity,
  nombre text not null check (char_length(nombre) between 2 and 80),
  correo text not null unique check (correo = lower(correo)),
  creado timestamptz not null default now(),
  completo_en timestamptz
);

create table if not exists public.pasaporte_sellos (
  pasaporte_id uuid not null references public.pasaportes(id) on delete cascade,
  stand_slug text not null references public.pasaporte_stands(slug) on update cascade on delete cascade,
  creado timestamptz not null default now(),
  primary key (pasaporte_id, stand_slug)
);

alter table public.pasaporte_stands enable row level security;
alter table public.pasaportes enable row level security;
alter table public.pasaporte_sellos enable row level security;
revoke all on public.pasaporte_stands, public.pasaportes, public.pasaporte_sellos from public, anon, authenticated;

-- El sorteo final solo acepta a quienes completaron el pasaporte (el formulario de correo del bootcamp queda apagado).
alter table public.sorteo_config add column if not exists solo_pasaporte boolean not null default false;
create or replace function public.sorteo_participar(p_correo text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare c public.sorteo_config; per public.people; mail text := lower(btrim(coalesce(p_correo, '')));
begin
  select * into c from public.sorteo_config;
  if c.solo_pasaporte then raise exception 'solo_pasaporte'; end if;
  if not c.abierto then raise exception 'sorteo_cerrado'; end if;
  if mail = '' or length(mail) > 200 or mail !~ '^[^@\s]+@[^@\s]+$' then raise exception 'correo_invalido'; end if;
  select * into per from public.people where lower(email) = mail limit 1;
  if per.id is null or not exists (select 1 from public.enrollments where person_id = per.id and offering_slug like 'bootcamp-%') then
    raise exception 'no_inscrito';
  end if;
  if exists (select 1 from public.sorteo_participantes where person_id = per.id) then raise exception 'ya_participa'; end if;
  insert into public.sorteo_participantes (person_id) values (per.id);
  return jsonb_build_object('nombre', public._sorteo_nombre(per.name));
end $$;

-- Lo que muestra la página: datos del titular, stands activos y sus sellos.
create or replace function public._pasaporte_json(p public.pasaportes) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'numero', p.numero, 'nombre', p.nombre, 'creado', p.creado, 'completo', p.completo_en is not null,
    'en_sorteo', exists (select 1 from public.people pe join public.sorteo_participantes sp on sp.person_id = pe.id where lower(pe.email) = p.correo),
    'stands', coalesce((select jsonb_agg(jsonb_build_object('slug', s.slug, 'nombre', s.nombre, 'lema', s.lema,
        'sellado', ps.creado) order by s.orden)
      from public.pasaporte_stands s left join public.pasaporte_sellos ps on ps.stand_slug = s.slug and ps.pasaporte_id = p.id
      where s.activo), '[]'::jsonb))
$$;

-- Si ya tiene todos los sellos de los stands activos: lo marca completo y lo anota en el sorteo final.
create or replace function public._pasaporte_revisar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.pasaportes; per uuid;
begin
  select * into p from public.pasaportes where id = p_id;
  if exists (select 1 from public.pasaporte_stands s where s.activo
             and not exists (select 1 from public.pasaporte_sellos x where x.pasaporte_id = p.id and x.stand_slug = s.slug)) then return; end if;
  if p.completo_en is null then update public.pasaportes set completo_en = now() where id = p.id; end if;
  select id into per from public.people where lower(email) = p.correo limit 1;
  if per is null then
    insert into public.people (name, email, affiliation) values (p.nombre, p.correo, 'Invitado Gran Final') returning id into per;
  end if;
  insert into public.sorteo_participantes (person_id) values (per) on conflict do nothing;
end $$;

-- Crear el pasaporte (o recuperarlo con el mismo correo, por ejemplo si cambió de celular).
create or replace function public.pasaporte_crear(p_nombre text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare mail text := lower(btrim(coalesce(p_correo, ''))); nom text := btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g')); p public.pasaportes;
begin
  if mail = '' or length(mail) > 200 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_invalido'; end if;
  select * into p from public.pasaportes where correo = mail;
  if p.id is null then
    if char_length(nom) < 2 or char_length(nom) > 80 then raise exception 'nombre_invalido'; end if;
    insert into public.pasaportes (nombre, correo) values (nom, mail) returning * into p;
  end if;
  return jsonb_build_object('token', p.token) || public._pasaporte_json(p);
end $$;

create or replace function public.pasaporte_ver(p_token uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare p public.pasaportes;
begin
  select * into p from public.pasaportes where token = p_token;
  if p.id is null then raise exception 'sin_pasaporte'; end if;
  return public._pasaporte_json(p);
end $$;

-- Sellar con el código del QR del stand.
create or replace function public.pasaporte_sellar(p_token uuid, p_codigo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p public.pasaportes; st public.pasaporte_stands; nuevo boolean;
begin
  select * into p from public.pasaportes where token = p_token;
  if p.id is null then raise exception 'sin_pasaporte'; end if;
  select * into st from public.pasaporte_stands where codigo = lower(btrim(coalesce(p_codigo, '')));
  if st.slug is null then raise exception 'codigo_invalido'; end if;
  if not st.activo then raise exception 'stand_inactivo'; end if;
  insert into public.pasaporte_sellos (pasaporte_id, stand_slug) values (p.id, st.slug) on conflict do nothing;
  nuevo := found;
  perform public._pasaporte_revisar(p.id);
  select * into p from public.pasaportes where id = p.id;
  return jsonb_build_object('sello', st.slug, 'nuevo', nuevo) || public._pasaporte_json(p);
end $$;

revoke all on function public._pasaporte_json(public.pasaportes), public._pasaporte_revisar(uuid) from public, anon, authenticated;
revoke all on function public.pasaporte_crear(text, text), public.pasaporte_ver(uuid), public.pasaporte_sellar(uuid, text) from public, anon, authenticated;
grant execute on function public.pasaporte_crear(text, text), public.pasaporte_ver(uuid), public.pasaporte_sellar(uuid, text) to anon, authenticated;
