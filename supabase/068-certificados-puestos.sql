-- Certificados: además del de participación, quien ganó un puesto (1.º, 2.º o 3.º de su track) tiene un segundo certificado.
alter table public.certificados add column if not exists tipo text not null default 'participacion' check (tipo in ('participacion','puesto'));
alter table public.certificados add column if not exists puesto smallint check (puesto between 1 and 3);
drop index if exists public.certificados_person_key;
create unique index if not exists certificados_person_tipo_key on public.certificados(person_id, tipo);

-- Da el certificado de puesto a todos los integrantes de un equipo: select public.certificado_dar_puesto('<id del equipo>', 1);
create or replace function public.certificado_dar_puesto(p_equipo uuid, p_puesto int) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into public.certificados (codigo, person_id, nombre, equipo, track, finalista, tipo, puesto)
  select 'HCIS-26-' || upper(substr(md5(c.person_id::text || 'p' || clock_timestamp()::text || random()::text), 1, 6)),
         c.person_id, c.nombre, c.equipo, c.track, true, 'puesto', p_puesto
  from public.certificados c
  join public.hack_team_members m on m.person_id = c.person_id and m.team_id = p_equipo
  where c.tipo = 'participacion'
  on conflict (person_id, tipo) do update set puesto = excluded.puesto;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.certificado_dar_puesto(uuid, int) from public, anon, authenticated;

create or replace function public._certificado_json(c public.certificados) returns jsonb
language sql immutable as $$
  select jsonb_build_object('codigo', c.codigo, 'nombre', c.nombre, 'equipo', c.equipo, 'track', c.track, 'finalista', c.finalista, 'tipo', c.tipo, 'puesto', c.puesto)
$$;
drop function if exists public._certificado_json(public.certificados, boolean);

create or replace function public._certificados_de(p_person uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(public._certificado_json(c) order by (c.tipo = 'puesto') desc, c.creado), '[]'::jsonb) from public.certificados c where c.person_id = p_person
$$;
revoke all on function public._certificados_de(uuid) from public, anon, authenticated;

create or replace function public.certificado_por_dni(p_secreto text, p_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare pid uuid;
begin
  if not public._certificado_secreto_ok(p_secreto) then raise exception 'no_autorizado'; end if;
  select p.id into pid from public.people p where p.dni_hash = p_hash and exists (select 1 from public.certificados c where c.person_id = p.id);
  if pid is null then return null; end if;
  return public._certificados_de(pid);
end $$;

create or replace function public.certificado_por_correo(p_secreto text, p_correo text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pid uuid; h text;
begin
  if not public._certificado_secreto_ok(p_secreto) then raise exception 'no_autorizado'; end if;
  select p.id, p.dni_hash into pid, h from public.people p
   where lower(btrim(p.email)) = lower(btrim(p_correo)) and exists (select 1 from public.certificados c where c.person_id = p.id) limit 1;
  if pid is null then return null; end if;
  if h is null then
    begin update public.people set dni_hash = p_hash where id = pid and dni_hash is null;
    exception when unique_violation then raise exception 'dni_en_uso'; end;
  elsif h <> p_hash then raise exception 'dni_distinto';
  end if;
  return public._certificados_de(pid);
end $$;
revoke all on function public.certificado_por_dni(text, text), public.certificado_por_correo(text, text, text) from public;
grant execute on function public.certificado_por_dni(text, text), public.certificado_por_correo(text, text, text) to anon, authenticated;

create or replace function public.certificado_verificar(p_codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(c) - 'person_id' - 'creado' from public.certificados c where c.codigo = upper(btrim(p_codigo))
$$;
