-- /verificar acepta el código completo (HCIS-26-6911B2), sin guiones o solo los 6 caracteres finales (6911B2).
create or replace function public.certificado_verificar(p_codigo text) returns jsonb
language sql stable security definer set search_path = public as $$
  with n as (select upper(regexp_replace(coalesce(p_codigo, ''), '[^A-Za-z0-9]', '', 'g')) as s)
  select to_jsonb(c) - 'person_id' - 'creado'
  from public.certificados c, n
  where c.codigo = case when length(n.s) = 6 then 'HCIS-26-' || n.s
                        when length(n.s) = 12 and n.s like 'HCIS26%' then 'HCIS-26-' || substr(n.s, 7)
                        else n.s end
$$;
