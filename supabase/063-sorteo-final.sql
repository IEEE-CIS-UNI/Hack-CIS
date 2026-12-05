-- Sorteo final de la Gran Final: desde /sorteo, quien modera escribe el premio y cuántos ganadores salen, y gira en vivo.
-- Cada ganador queda con el premio que le tocó (para escribirles después). Participan solo quienes completaron el pasaporte.

alter table public.sorteo_participantes add column if not exists premio text;

create or replace function public.sorteo_estado(p_control uuid default null) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare c public.sorteo_config; admin boolean := public._sorteo_es_admin();
begin
  select * into c from public.sorteo_config;
  return jsonb_build_object(
    'abierto', c.abierto, 'premios', c.premios, 'titulo', c.titulo, 'admin', admin, 'solo_pasaporte', c.solo_pasaporte,
    'control_ok', public._sorteo_tiene_control(p_control),
    'participantes', (select count(*)::int from public.sorteo_participantes),
    'ganadores', coalesce((select jsonb_agg(public._sorteo_nombre(p.name) order by s.orden_ganador)
                   from public.sorteo_participantes s join public.people p on p.id = s.person_id where s.orden_ganador is not null), '[]'::jsonb),
    'detalle', coalesce((select jsonb_agg(jsonb_build_object('nombre', public._sorteo_nombre(p.name), 'premio', s.premio) order by s.orden_ganador)
                   from public.sorteo_participantes s join public.people p on p.id = s.person_id where s.orden_ganador is not null), '[]'::jsonb),
    'ruleta', case when admin then coalesce((select jsonb_agg(public._sorteo_nombre(p.name) order by s.creado)
                   from public.sorteo_participantes s join public.people p on p.id = s.person_id where s.orden_ganador is null), '[]'::jsonb) end);
end $$;

-- Premio en juego y cuántos ganadores más salen con él (se suman a los que ya salieron).
create or replace function public.sorteo_configurar(p_titulo text, p_cantidad int, p_control uuid) returns boolean
language plpgsql security definer set search_path = public, auth as $$
declare t text := btrim(coalesce(p_titulo, '')); n int;
begin
  if not public._sorteo_es_admin() then raise exception 'no_admin'; end if;
  if not public._sorteo_tiene_control(p_control) then raise exception 'control_perdido'; end if;
  if char_length(t) < 2 or char_length(t) > 120 then raise exception 'premio_invalido'; end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 50 then raise exception 'cantidad_invalida'; end if;
  select count(*) into n from public.sorteo_participantes where orden_ganador is not null;
  update public.sorteo_config set titulo = t, premios = n + p_cantidad where id = 1;
  return true;
end $$;

-- Al salir un ganador, se anota el premio en juego.
create or replace function public._sorteo_anotar_premio_final() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.orden_ganador is not null and old.orden_ganador is null then
    new.premio := (select titulo from public.sorteo_config where id = 1);
  end if;
  return new;
end $$;
drop trigger if exists sorteo_premio_final on public.sorteo_participantes;
create trigger sorteo_premio_final before update of orden_ganador on public.sorteo_participantes
  for each row execute function public._sorteo_anotar_premio_final();

create or replace function public.sorteo_ganadores_contacto(p_control uuid) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public._sorteo_es_admin() then raise exception 'no_admin'; end if;
  if not public._sorteo_tiene_control(p_control) then raise exception 'control_perdido'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('orden', s.orden_ganador, 'nombre', p.name, 'correo', p.email, 'celular', p.phone, 'premio', s.premio) order by s.orden_ganador)
    from public.sorteo_participantes s join public.people p on p.id = s.person_id where s.orden_ganador is not null), '[]'::jsonb);
end $$;

revoke all on function public.sorteo_configurar(text, int, uuid), public._sorteo_anotar_premio_final() from public, anon, authenticated;
grant execute on function public.sorteo_configurar(text, int, uuid) to authenticated;
update public.sorteo_config set titulo = 'Sorteo final de la Gran Final', premios = 1 where id = 1 and solo_pasaporte;
