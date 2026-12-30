-- =====================================================================
-- F3.6 - En Tu Salsa: funciones para las fotos de un producto
--
-- * La PRIMERA foto es siempre la principal (la que se ve en la tienda).
--   Estas funciones mantienen esa regla al agregar, ordenar y borrar.
-- * Cada una hace todos sus pasos juntos o no hace ninguno.
-- * security invoker = corren con los permisos de quien las llama (F1.6):
--   solo el administrador puede cambiar algo.
-- * Trabajan con los DATOS de las fotos. Los archivos (en el bucket
--   "catalogo") los sube y los borra el panel.
-- * No crea tablas ni modifica los datos que ya están cargados.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Agregar una foto al final. Si es la única, queda como principal.
-- ---------------------------------------------------------------------
create function public.agregar_foto(p_producto uuid, p_ruta text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- "for update" hace esperar a otro dispositivo que esté cambiando lo mismo
  perform 1 from public.products where id = p_producto for update;
  if not found then
    raise exception 'El producto no existe' using errcode = 'PT404';
  end if;

  insert into public.product_images (product_id, storage_path, sort_order, is_main)
  select p_producto, p_ruta, coalesce(max(i.sort_order), 0) + 1, count(*) = 0
  from public.product_images i
  where i.product_id = p_producto;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Guardar el orden: recibe TODAS las fotos del producto y las numera
--    1, 2, 3... La primera queda como principal. Si la lista cambió desde
--    otro dispositivo, no guarda nada y avisa.
-- ---------------------------------------------------------------------
create function public.ordenar_fotos(p_producto uuid, p_ids uuid[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_cambiadas integer;
  v_total     integer;
begin
  perform 1 from public.products where id = p_producto for update;

  -- Primero se le saca la marca a la principal: no puede haber dos a la vez
  update public.product_images i
  set sort_order = o.posicion, is_main = false
  from unnest(p_ids) with ordinality as o (id, posicion)
  where i.id = o.id and i.product_id = p_producto;
  get diagnostics v_cambiadas = row_count;

  select count(*) into v_total
  from public.product_images
  where product_id = p_producto;

  if v_cambiadas <> coalesce(cardinality(p_ids), 0) or v_cambiadas <> v_total then
    raise exception 'La lista de fotos cambió' using errcode = 'PT409';
  end if;

  update public.product_images set is_main = true where id = p_ids[1];
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Borrar una foto. Si era la principal, pasa a serlo la siguiente.
--    Devuelve la ruta del archivo, para que el panel lo borre del bucket.
-- ---------------------------------------------------------------------
create function public.borrar_foto(p_id uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_producto uuid;
  v_ruta     text;
begin
  select product_id into v_producto from public.product_images where id = p_id;
  perform 1 from public.products where id = v_producto for update;

  delete from public.product_images where id = p_id returning storage_path into v_ruta;
  if not found then
    raise exception 'La foto no existe' using errcode = 'PT404';
  end if;

  if not exists (
    select 1 from public.product_images where product_id = v_producto and is_main
  ) then
    update public.product_images set is_main = true
    where id = (
      select id from public.product_images
      where product_id = v_producto
      order by sort_order, id
      limit 1
    );
  end if;

  return v_ruta;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Permisos: un visitante ni siquiera puede llamarlas
-- ---------------------------------------------------------------------
revoke execute on function public.agregar_foto(uuid, text)    from public, anon;
revoke execute on function public.ordenar_fotos(uuid, uuid[]) from public, anon;
revoke execute on function public.borrar_foto(uuid)           from public, anon;
grant  execute on function public.agregar_foto(uuid, text)    to authenticated;
grant  execute on function public.ordenar_fotos(uuid, uuid[]) to authenticated;
grant  execute on function public.borrar_foto(uuid)           to authenticated;

commit;

-- Control: tienen que aparecer 3 filas, con visitante = false y con_sesion = true
select p.proname as funcion,
       has_function_privilege('anon', p.oid, 'execute')          as visitante,
       has_function_privilege('authenticated', p.oid, 'execute') as con_sesion
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('agregar_foto', 'ordenar_fotos', 'borrar_foto')
order by p.proname;
