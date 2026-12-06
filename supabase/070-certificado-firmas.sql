-- Las firmas de los certificados ya no se sirven como archivos públicos: viven aquí y solo viajan dentro de la respuesta
-- de un certificado pedido con DNI o correo válido (misma regla del secreto compartido que el resto).
create table if not exists public.certificado_firmas (clave text primary key, imagen text not null);
alter table public.certificado_firmas enable row level security;
revoke all on public.certificado_firmas from public, anon, authenticated;

create or replace function public.certificado_firmas(p_secreto text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public._certificado_secreto_ok(p_secreto) then raise exception 'no_autorizado'; end if;
  return coalesce((select jsonb_object_agg(clave, imagen) from public.certificado_firmas), '{}'::jsonb);
end $$;
revoke all on function public.certificado_firmas(text) from public;
grant execute on function public.certificado_firmas(text) to anon, authenticated;
