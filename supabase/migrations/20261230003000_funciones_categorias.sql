-- =====================================================================
-- F3.3 - En Tu Salsa: funciones para ordenar y borrar categorías
--
-- * Una función es un grupo de pasos que la base ejecuta juntos: se hacen
--   TODOS o no se hace NINGUNO. Si se corta internet en el medio, no quedan
--   productos a medio mover ni categorías con el orden mezclado.
-- * security invoker = corren con los permisos de quien las llama, así que
--   valen las mismas políticas de F1.6: solo el administrador puede cambiar algo.
-- * No crea tablas ni modifica los datos que ya están cargados.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Guardar el orden: recibe los id en el orden deseado y los numera 1, 2, 3...
-- ---------------------------------------------------------------------
create function public.ordenar_categorias(p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cambiadas integer;
begin
  update public.categories c
  set sort_order = o.posicion
  from unnest(p_ids) with ordinality as o (id, posicion)
  where c.id = o.id;

  get diagnostics v_cambiadas = row_count;
  if v_cambiadas <> coalesce(cardinality(p_ids), 0) then
    raise exception 'Alguna categoría de la lista no existe' using errcode = 'PT404';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Borrar una categoría, pasando antes sus productos a otra (p_destino).
--    Los productos van al final de la categoría nueva, en el orden que tenían.
--    Sin p_destino solo borra si está vacía: si tiene productos, la base
--    lo rechaza (on delete restrict, F1.5).
-- ---------------------------------------------------------------------
create function public.borrar_categoria(p_id uuid, p_destino uuid default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if p_destino is not null then
    update public.products p
    set category_id = p_destino,
        sort_order  = n.posicion
    from (
      select x.id,
             (select coalesce(max(d.sort_order), 0)
              from public.products d
              where d.category_id = p_destino)
             + row_number() over (order by x.sort_order, x.name) as posicion
      from public.products x
      where x.category_id = p_id
    ) n
    where p.id = n.id;
  end if;

  delete from public.categories where id = p_id;
  if not found then
    raise exception 'La categoría no existe' using errcode = 'PT404';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Permisos: un visitante ni siquiera puede llamarlas
-- ---------------------------------------------------------------------
revoke execute on function public.ordenar_categorias(uuid[])    from public, anon;
revoke execute on function public.borrar_categoria(uuid, uuid)  from public, anon;
grant  execute on function public.ordenar_categorias(uuid[])    to authenticated;
grant  execute on function public.borrar_categoria(uuid, uuid)  to authenticated;

commit;

-- Control: tienen que aparecer 2 filas, con visitante = false y con_sesion = true
select p.proname as funcion,
       has_function_privilege('anon', p.oid, 'execute')          as visitante,
       has_function_privilege('authenticated', p.oid, 'execute') as con_sesion
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('ordenar_categorias', 'borrar_categoria')
order by p.proname;
