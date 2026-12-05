-- Copia permanente de los ganadores del sorteo final: «Reiniciar» en /sorteo borra la ruleta, pero no este registro.
-- Va aparte de sorteo_premios para no mezclarse con /elige (cursos de MayuGo y We).
create table if not exists public.sorteo_final_ganadores (
  id bigint generated always as identity primary key,
  person_id uuid references public.people(id) on delete set null,
  nombre text not null,
  correo text not null,
  celular text,
  premio text not null,
  ganado_en timestamptz not null default now()
);
alter table public.sorteo_final_ganadores enable row level security;
revoke all on public.sorteo_final_ganadores from public, anon, authenticated;

create or replace function public._sorteo_anotar_premio_final() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.orden_ganador is not null and old.orden_ganador is null then
    new.premio := (select titulo from public.sorteo_config where id = 1);
    if (select solo_pasaporte from public.sorteo_config where id = 1) then
      insert into public.sorteo_final_ganadores (person_id, nombre, correo, celular, premio)
      select p.id, p.name, p.email, p.phone, new.premio from public.people p where p.id = new.person_id;
    end if;
  end if;
  return new;
end $$;
