-- =====================================================================
-- F3.4 - En Tu Salsa: función para ordenar los productos de una categoría
--
-- * Recibe TODOS los productos de una categoría en el orden deseado y los
--   numera 1, 2, 3... Se guarda todo junto o no se guarda nada.
-- * Si la lista no coincide con lo que hay en la base (por ejemplo, alguien
--   agregó o movió un producto desde otro dispositivo), no cambia nada y avisa.
-- * security invoker = corre con los permisos de quien la llama (F1.6): solo
--   el administrador puede cambiar algo.
-- * No crea tablas ni modifica los datos que ya están cargados.
-- =====================================================================

begin;

create function public.ordenar_productos(p_categoria uuid, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cambiados integer;
  v_total     integer;
begin
  update public.products p
  set sort_order = o.posicion
  from unnest(p_ids) with ordinality as o (id, posicion)
  where p.id = o.id and p.category_id = p_categoria;
  get diagnostics v_cambiados = row_count;

  select count(*) into v_total
  from public.products
  where category_id = p_categoria;

  if v_cambiados <> coalesce(cardinality(p_ids), 0) or v_cambiados <> v_total then
    raise exception 'La lista de productos cambió' using errcode = 'PT409';
  end if;
end;
$$;

-- Un visitante ni siquiera puede llamarla
revoke execute on function public.ordenar_productos(uuid, uuid[]) from public, anon;
grant  execute on function public.ordenar_productos(uuid, uuid[]) to authenticated;

commit;

-- Control: tiene que aparecer 1 fila, con visitante = false y con_sesion = true
select p.proname as funcion,
       has_function_privilege('anon', p.oid, 'execute')          as visitante,
       has_function_privilege('authenticated', p.oid, 'execute') as con_sesion
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'ordenar_productos';
