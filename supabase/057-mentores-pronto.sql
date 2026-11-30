-- 057 · Mentores sin enlace todavía: se publican como «Pronto». Va después de 054. Idempotente.

alter table public.mentores alter column enlace drop not null;

create or replace function public.mentores_ver() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
declare per public.people; puede boolean := coalesce(public._sorteo_es_admin(), false);
begin
  if not puede and auth.uid() is not null then
    per := public._yo();
    puede := per.id is not null and exists (select 1 from public.enrollments e where e.person_id = per.id and e.offering_slug = 'hack'
      and e.attendance in ('pendiente', 'confirmado')) and not public._hack_en_espera(per.id);
  end if;
  return jsonb_build_object('puede_agendar', puede, 'con_sesion', auth.uid() is not null,
    'cierra', timestamptz '2026-12-02 12:00:00-05', 'abierto', now() <= timestamptz '2026-12-02 12:00:00-05',
    'mentores', coalesce((select jsonb_agg(jsonb_build_object('nombre', m.nombre, 'cargo', m.cargo, 'enfoque', m.enfoque, 'titulo', m.titulo,
        'bio', m.bio, 'horario', m.horario, 'minutos', m.minutos, 'linkedin', m.linkedin, 'foto', m.foto, 'pronto', m.enlace is null,
        'enlace', case when puede and now() <= timestamptz '2026-12-02 12:00:00-05' then m.enlace end) order by m.orden, m.nombre)
      from public.mentores m where m.visible), '[]'::jsonb));
end $$;
revoke all on function public.mentores_ver() from public;
grant execute on function public.mentores_ver() to anon, authenticated;
