-- Pasaporte: "completo" se calcula con los stands activos de ahora (si se activa un stand nuevo, vuelve a faltar ese
-- sello y sale del sorteo hasta tenerlo), el nombre pide nombre y apellido, y el correo se normaliza para que un mismo
-- buzón no saque varios pasaportes (mayúsculas, alias con +, y puntos en Gmail).

create or replace function public._pasaporte_correo(p text) returns text
language sql immutable set search_path = public as $$
  select case when d in ('gmail.com', 'googlemail.com') then replace(split_part(u, '+', 1), '.', '') || '@gmail.com'
              else split_part(u, '+', 1) || '@' || d end
  from (select split_part(m, '@', 1) u, split_part(m, '@', 2) d from (select lower(btrim(coalesce(p, ''))) m) x) y
$$;

create or replace function public._pasaporte_completo(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.pasaporte_stands s where s.activo
    and not exists (select 1 from public.pasaporte_sellos x where x.pasaporte_id = p_id and x.stand_slug = s.slug))
$$;

create or replace function public._pasaporte_json(p public.pasaportes) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'numero', p.numero, 'nombre', p.nombre, 'creado', p.creado, 'completo', public._pasaporte_completo(p.id),
    'en_sorteo', exists (select 1 from public.people pe join public.sorteo_participantes sp on sp.person_id = pe.id where public._pasaporte_correo(pe.email) = p.correo),
    'stands', coalesce((select jsonb_agg(jsonb_build_object('slug', s.slug, 'nombre', s.nombre, 'lema', s.lema,
        'sellado', ps.creado) order by s.orden)
      from public.pasaporte_stands s left join public.pasaporte_sellos ps on ps.stand_slug = s.slug and ps.pasaporte_id = p.id
      where s.activo), '[]'::jsonb))
$$;

create or replace function public._pasaporte_revisar(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p public.pasaportes; per uuid;
begin
  select * into p from public.pasaportes where id = p_id;
  select id into per from public.people where public._pasaporte_correo(email) = p.correo order by (affiliation = 'Invitado Gran Final') limit 1;
  if not public._pasaporte_completo(p.id) then
    update public.pasaportes set completo_en = null where id = p.id and completo_en is not null;
    if per is not null then delete from public.sorteo_participantes where person_id = per; end if;
    return;
  end if;
  if p.completo_en is null then update public.pasaportes set completo_en = now() where id = p.id; end if;
  if per is null then
    insert into public.people (name, email, affiliation) values (p.nombre, p.correo, 'Invitado Gran Final') returning id into per;
  end if;
  insert into public.sorteo_participantes (person_id) values (per) on conflict do nothing;
end $$;

-- Al activar o apagar un stand, se recalcula quién está completo.
create or replace function public._pasaporte_stands_cambio() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public._pasaporte_revisar(id) from public.pasaportes;
  return null;
end $$;
drop trigger if exists pasaporte_stands_cambio on public.pasaporte_stands;
create trigger pasaporte_stands_cambio after update of activo or insert or delete on public.pasaporte_stands
  for each statement execute function public._pasaporte_stands_cambio();

create or replace function public.pasaporte_crear(p_nombre text, p_correo text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare mail text := public._pasaporte_correo(p_correo);
        nom text := initcap(btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g')));
        p public.pasaportes;
begin
  if length(mail) > 200 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo_invalido'; end if;
  select * into p from public.pasaportes where correo = mail;
  if p.id is null then
    -- Nombre y apellido: al menos dos palabras de 2+ letras, solo letras (con tildes), espacios, guion o apóstrofo.
    if char_length(nom) > 80 or nom !~ '^[[:alpha:]''-]{2,}( [[:alpha:]''-]+)* [[:alpha:]''-]{2,}$' then raise exception 'nombre_invalido'; end if;
    insert into public.pasaportes (nombre, correo) values (nom, mail) returning * into p;
  end if;
  return jsonb_build_object('token', p.token) || public._pasaporte_json(p);
end $$;

revoke all on function public._pasaporte_correo(text), public._pasaporte_completo(uuid), public._pasaporte_stands_cambio() from public, anon, authenticated;
