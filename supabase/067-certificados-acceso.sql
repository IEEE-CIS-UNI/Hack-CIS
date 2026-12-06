-- Certificados: cada participante que entregó proyecto saca el suyo con su DNI (o con su correo, y ahí se registra su DNI).
-- Solo el servidor de la web puede llamar a estas funciones: exigen el secreto compartido (su hash vive en certificados_config).
create table if not exists public.certificados_config (id boolean primary key default true check (id), secreto_hash text not null);
alter table public.certificados_config enable row level security;
revoke all on public.certificados_config from public, anon, authenticated;

insert into public.certificados (codigo, person_id, nombre, equipo, track, finalista)
select 'HCIS-26-' || upper(substr(md5(p.id::text || clock_timestamp()::text || random()::text), 1, 6)),
       p.id, p.name, t.name, t.track_slug,
       exists (select 1 from public.revision_elegidos e where e.team_id = t.id)
from (select distinct on (m.person_id) m.person_id, t.id as tid from public.hack_team_members m
        join public.hack_teams t on t.id = m.team_id
       where coalesce(t.repo_url,'') <> '' or coalesce(t.slides_url,'') <> '' or coalesce(t.video_url,'') <> '' or coalesce(t.demo_url,'') <> ''
       order by m.person_id, t.created_at) x
join public.people p on p.id = x.person_id
join public.hack_teams t on t.id = x.tid
where not exists (select 1 from public.certificados c where c.person_id = p.id);
create unique index if not exists certificados_person_key on public.certificados(person_id);

create or replace function public._certificado_json(c public.certificados, registrado boolean) returns jsonb
language sql immutable as $$
  select jsonb_build_object('codigo', c.codigo, 'nombre', c.nombre, 'equipo', c.equipo, 'track', c.track, 'finalista', c.finalista, 'dni_registrado', registrado)
$$;

create or replace function public._certificado_secreto_ok(p_secreto text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.certificados_config where secreto_hash = encode(sha256(convert_to(coalesce(p_secreto,''), 'UTF8')), 'hex'))
$$;
revoke all on function public._certificado_secreto_ok(text) from public, anon, authenticated;

create or replace function public.certificado_por_dni(p_secreto text, p_hash text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.certificados;
begin
  if not public._certificado_secreto_ok(p_secreto) then raise exception 'no_autorizado'; end if;
  select ce.* into c from public.certificados ce join public.people p on p.id = ce.person_id where p.dni_hash = p_hash;
  if not found then return null; end if;
  return public._certificado_json(c, true);
end $$;

create or replace function public.certificado_por_correo(p_secreto text, p_correo text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.certificados; pid uuid; h text;
begin
  if not public._certificado_secreto_ok(p_secreto) then raise exception 'no_autorizado'; end if;
  select p.id, p.dni_hash into pid, h from public.people p join public.certificados ce on ce.person_id = p.id
   where lower(btrim(p.email)) = lower(btrim(p_correo)) limit 1;
  if not found then return null; end if;
  select * into c from public.certificados where person_id = pid;
  if h is null then
    begin update public.people set dni_hash = p_hash where id = pid and dni_hash is null;
    exception when unique_violation then raise exception 'dni_en_uso'; end;
  elsif h <> p_hash then raise exception 'dni_distinto';
  end if;
  return public._certificado_json(c, true);
end $$;
revoke all on function public.certificado_por_dni(text, text), public.certificado_por_correo(text, text, text) from public;
grant execute on function public.certificado_por_dni(text, text), public.certificado_por_correo(text, text, text) to anon, authenticated;
