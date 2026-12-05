-- Respaldo por si falla la ruleta: quien modera descarga a todos los participantes (con su contacto) en CSV.
create or replace function public.sorteo_participantes_lista(p_control uuid) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public._sorteo_es_admin() then raise exception 'no_admin'; end if;
  if not public._sorteo_tiene_control(p_control) then raise exception 'control_perdido'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('nombre', p.name, 'correo', p.email, 'celular', p.phone,
      'entro', s.creado, 'ganador', s.orden_ganador, 'premio', s.premio) order by s.creado)
    from public.sorteo_participantes s join public.people p on p.id = s.person_id), '[]'::jsonb);
end $$;
revoke all on function public.sorteo_participantes_lista(uuid) from public, anon, authenticated;
grant execute on function public.sorteo_participantes_lista(uuid) to authenticated;
