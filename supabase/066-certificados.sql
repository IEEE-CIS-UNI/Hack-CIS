-- Certificados de participación de la Gran Final: cualquiera puede verificar un certificado con su código.
create table if not exists public.certificados (
  codigo text primary key,
  person_id uuid references public.people(id) on delete set null,
  nombre text not null,
  equipo text not null,
  track text not null,
  finalista boolean not null default false,
  creado timestamptz not null default now()
);
alter table public.certificados enable row level security;
revoke all on public.certificados from public, anon, authenticated;

create or replace function public.certificado_verificar(p_codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(c) - 'person_id' - 'creado'
  from public.certificados c
  where c.codigo = upper(btrim(p_codigo))
$$;
revoke all on function public.certificado_verificar(text) from public;
grant execute on function public.certificado_verificar(text) to anon, authenticated;
