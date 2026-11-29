-- Una noche más para armar equipo: hasta el domingo 29 a las 11:00 a. m. (la elección de track sigue cerrando a las 12:00 m.).
update public.equipos_config set cierra = '2026-11-29 11:00:00-05';

-- «Agrúpenme» admite apuntarse hasta la segunda tanda (domingo 10:00 a. m.)
CREATE OR REPLACE FUNCTION public.agrupar_por_token(p_token text, p_accion text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare per public.people; cierra constant timestamptz := timestamptz '2026-11-29 10:00:00-05'; estado text;
begin
  select * into per from public.people where length(p_token) = 32 and card_token = p_token;
  if per.id is null then return jsonb_build_object('estado', 'invalido'); end if;
  if coalesce(p_accion, '') not in ('', 'apuntar', 'quitar') then raise exception 'accion_invalida'; end if;

  if public._equipo_de(per.id) is not null then estado := 'con_equipo';
  elsif now() > cierra then estado := 'cerrado';
  elsif not exists (select 1 from public.enrollments e where e.person_id = per.id and e.offering_slug = 'hack'
          and e.attendance in ('pendiente', 'confirmado')) or public._hack_en_espera(per.id) then estado := 'sin_cupo';
  else
    estado := 'listo';
    if p_accion = 'apuntar' then
      -- apuntarse confirma la participación (sin eso no se puede estar en un equipo)
      if not public._puede_equipo(per.id) then perform public._asistencia(per.id, 'confirmo'); end if;
      insert into public.agrupar_apuntados (person_id) values (per.id) on conflict do nothing;
    elsif p_accion = 'quitar' then
      delete from public.agrupar_apuntados where person_id = per.id;
    end if;
  end if;

  return jsonb_build_object('estado', estado,
    'nombre', split_part(btrim(coalesce(per.display_name, per.name)), ' ', 1),
    'apuntado', exists (select 1 from public.agrupar_apuntados a where a.person_id = per.id),
    'total', (select count(*)::int from public.agrupar_apuntados a where public._equipo_de(a.person_id) is null));
end $function$;
