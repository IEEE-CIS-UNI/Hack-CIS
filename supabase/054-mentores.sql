-- 054 · /mentorias: galería de mentores. Se cargan desde la base (sin desplegar la web).
-- Lo público (nombre, foto, bio, horario) lo ve cualquiera; el enlace para agendar, solo quien está inscrito en la
-- hackathon con su sesión iniciada (o la organización). Idempotente.

create table if not exists public.mentores (
  id bigint generated always as identity primary key,
  nombre text not null unique,
  cargo text,
  enfoque text not null check (enfoque in ('diseno', 'vibecoding', 'ia', 'tecnica', 'pitch')),
  titulo text not null,
  bio text check (char_length(bio) <= 220),
  horario text,
  minutos int,
  enlace text not null check (enlace like 'https://%'),
  linkedin text check (linkedin like 'https://%'),
  foto text check (foto like 'data:image/%' or foto like 'https://%'),
  orden int not null default 100,
  visible boolean not null default true
);
alter table public.mentores enable row level security;
revoke all on public.mentores from public, anon, authenticated;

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
        'bio', m.bio, 'horario', m.horario, 'minutos', m.minutos, 'linkedin', m.linkedin, 'foto', m.foto,
        'enlace', case when puede and now() <= timestamptz '2026-12-02 12:00:00-05' then m.enlace end) order by m.orden, m.nombre)
      from public.mentores m where m.visible), '[]'::jsonb));
end $$;
revoke all on function public.mentores_ver() from public;
grant execute on function public.mentores_ver() to anon, authenticated;
