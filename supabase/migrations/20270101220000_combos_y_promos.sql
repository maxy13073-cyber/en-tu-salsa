-- =====================================================================
-- F3.7 - En Tu Salsa: guardar combos y cargar las promos automáticas
--
-- * Un combo y sus componentes están en dos tablas. Estas funciones guardan
--   las dos partes juntas: o queda todo guardado o no cambia nada.
-- * security invoker = corren con los permisos de quien las llama (F1.6):
--   solo el administrador puede cambiar algo.
-- * También carga las 2 promos acordadas con los dueños (enmienda E4).
-- * No crea tablas ni modifica productos, precios o categorías.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Guardar un combo con sus componentes
--    p_id vacío = combo nuevo, que nace OCULTO (is_active = false).
--    p_items: [{"presentacion": "<id>", "cantidad": 2}, ...]
-- ---------------------------------------------------------------------
create function public.guardar_combo(
  p_id          uuid,
  p_nombre      text,
  p_descripcion text,
  p_precio      numeric,
  p_items       jsonb
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id       uuid := p_id;
  v_cargados integer;
begin
  if v_id is null then
    insert into public.combos (name, description, price, is_active)
    values (p_nombre, p_descripcion, p_precio, false)
    returning id into v_id;
  else
    update public.combos
    set name = p_nombre, description = p_descripcion, price = p_precio
    where id = v_id;
    if not found then
      raise exception 'El combo no existe' using errcode = 'PT404';
    end if;
    delete from public.combo_items where combo_id = v_id;
  end if;

  insert into public.combo_items (combo_id, product_id, variant_id, quantity)
  select v_id, v.product_id, v.id, i.cantidad
  from jsonb_to_recordset(p_items) as i (presentacion uuid, cantidad integer)
  join public.product_variants v on v.id = i.presentacion;
  get diagnostics v_cargados = row_count;

  if v_cargados = 0 or v_cargados <> jsonb_array_length(p_items) then
    raise exception 'Falta alguna presentación del combo' using errcode = 'PT422';
  end if;

  return v_id;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. Guardar una promo por cantidad con los productos que entran
-- ---------------------------------------------------------------------
create function public.guardar_promo_cantidad(
  p_id        uuid,
  p_nombre    text,
  p_dias      smallint[],
  p_aviso     text,
  p_minimo    integer,
  p_precio    numeric,
  p_productos uuid[]
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.promotions
  set name = p_nombre, valid_days = p_dias, notice = p_aviso,
      min_quantity = p_minimo, unit_price = p_precio
  where id = p_id and type = 'quantity_price';
  if not found then
    raise exception 'La promo no existe' using errcode = 'PT404';
  end if;

  delete from public.promotion_products where promotion_id = p_id;
  insert into public.promotion_products (promotion_id, product_id)
  select p_id, unnest(p_productos);
end;
$$;

-- ---------------------------------------------------------------------
-- 3. Permisos: un visitante ni siquiera puede llamarlas
-- ---------------------------------------------------------------------
revoke execute on function public.guardar_combo(uuid, text, text, numeric, jsonb)
  from public, anon;
revoke execute on function public.guardar_promo_cantidad(uuid, text, smallint[], text, integer, numeric, uuid[])
  from public, anon;
grant execute on function public.guardar_combo(uuid, text, text, numeric, jsonb)
  to authenticated;
grant execute on function public.guardar_promo_cantidad(uuid, text, smallint[], text, integer, numeric, uuid[])
  to authenticated;

-- ---------------------------------------------------------------------
-- 4. Las 2 promos acordadas. Días: 0=domingo ... 6=sábado; vacío = todos.
--    Si falta una categoría o un postre, avisa y no guarda nada.
-- ---------------------------------------------------------------------
do $$
declare
  v_pastas   uuid;
  v_salsas   uuid;
  v_promo    uuid;
  v_cargados integer;
begin
  if exists (select 1 from public.promotions) then
    raise exception 'Ya hay promos cargadas: no se cambió nada';
  end if;

  select id into v_pastas from public.categories where slug = 'pastas-artesanales';
  select id into v_salsas from public.categories where slug = 'salsas';
  if v_pastas is null or v_salsas is null then
    raise exception 'No se encontró la categoría de pastas o la de salsas';
  end if;

  insert into public.promotions
    (name, type, valid_days, notice, category_a_id, category_b_id, discount_percent)
  values
    ('Pasta + Salsa', 'pair_discount', '{2,3,4,5}',
     'Promo válida retirando de martes a viernes.', v_pastas, v_salsas, 10);

  insert into public.promotions (name, type, notice, min_quantity, unit_price)
  values ('Postres individuales', 'quantity_price',
          'Podés combinarlos como quieras.', 2, 5500)
  returning id into v_promo;

  insert into public.promotion_products (promotion_id, product_id)
  select v_promo, id from public.products
  where legacy_id in ('pi0', 'pi1', 'pi2', 'pi3', 'pi4');
  get diagnostics v_cargados = row_count;
  if v_cargados <> 5 then
    raise exception 'Se esperaban 5 postres individuales y hay %', v_cargados;
  end if;
end;
$$;

commit;

-- Control: tienen que aparecer 4 filas, todas con OK
select 'Funcion ' || p.proname as control,
       case when not has_function_privilege('anon', p.oid, 'execute')
             and has_function_privilege('authenticated', p.oid, 'execute')
            then 'OK' else 'FALLO' end as resultado
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname in ('guardar_combo', 'guardar_promo_cantidad')
union all
select 'Promo ' || name, case when is_active then 'OK' else 'FALLO' end
from public.promotions
order by 1;
