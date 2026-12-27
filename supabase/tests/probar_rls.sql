-- =====================================================================
-- Prueba de permisos RLS (F1.6). Se corre en el SQL Editor de Supabase.
-- Carga datos de mentira, prueba como visitante / cuenta común /
-- administrador, y DESHACE todo: no deja nada guardado.
-- Resultado esperado: 10 filas, todas con OK.
-- =====================================================================

create or replace function pg_temp.probar_rls()
returns table (prueba text, resultado text)
language plpgsql
as $$
declare
  r     text[] := '{}';
  cat_a uuid := gen_random_uuid();   -- categoría activa
  cat_b uuid := gen_random_uuid();   -- categoría desactivada
  p_ok  uuid := gen_random_uuid();   -- producto visible
  p_oc  uuid := gen_random_uuid();   -- producto oculto
  p_cat uuid := gen_random_uuid();   -- publicado, pero en categoría desactivada
  todos uuid[] := array[p_ok, p_oc, p_cat];
  n     integer;
  i     integer;
begin
  begin
    -- Datos de mentira
    insert into public.categories (id, name, slug, is_active) values
      (cat_a, 'Prueba A', 'prueba-' || cat_a, true),
      (cat_b, 'Prueba B', 'prueba-' || cat_b, false);
    insert into public.products (id, name, category_id, is_published) values
      (p_ok, 'Visible', cat_a, true),
      (p_oc, 'Oculto', cat_a, false),
      (p_cat, 'Categoria oculta', cat_b, true);
    insert into public.product_variants (product_id, label, unit, price)
      select unnest(todos), '1 kg', 'kg', 1000;

    -- ---------- Visitante sin cuenta ----------
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    select count(*) into n from public.categories where id in (cat_a, cat_b);
    r := r || array['Visitante: ve solo la categoria activa', (n = 1)::text];

    select count(*) into n from public.products where id = any (todos);
    r := r || array['Visitante: ve solo el producto publicado', (n = 1)::text];

    select count(*) into n from public.product_variants where product_id = any (todos);
    r := r || array['Visitante: no ve precios de productos ocultos', (n = 1)::text];

    begin
      insert into public.categories (name, slug) values ('Hackeo', 'hackeo');
      r := r || array['Visitante: NO puede crear', 'false'];
    exception when insufficient_privilege then
      r := r || array['Visitante: NO puede crear', 'true'];
    end;

    begin
      update public.product_variants set price = 1 where product_id = p_ok;
      r := r || array['Visitante: NO puede cambiar precios', 'false'];
    exception when insufficient_privilege then
      r := r || array['Visitante: NO puede cambiar precios', 'true'];
    end;

    begin
      delete from public.products where id = p_ok;
      r := r || array['Visitante: NO puede borrar', 'false'];
    exception when insufficient_privilege then
      r := r || array['Visitante: NO puede borrar', 'true'];
    end;

    -- ---------- Cuenta común (con sesión, pero no es admin) ----------
    -- user_metadata lo puede editar el propio usuario: no tiene que servir.
    set local role authenticated;
    perform set_config('request.jwt.claims',
      '{"role":"authenticated","app_metadata":{},"user_metadata":{"role":"admin"}}', true);

    begin
      insert into public.categories (name, slug) values ('Hackeo', 'hackeo');
      r := r || array['Cuenta comun: NO puede crear', 'false'];
    exception when insufficient_privilege then
      r := r || array['Cuenta comun: NO puede crear', 'true'];
    end;

    update public.product_variants set price = 1 where product_id = p_ok;
    get diagnostics n = row_count;
    r := r || array['Cuenta comun: NO puede cambiar precios', (n = 0)::text];

    -- ---------- Administrador ----------
    perform set_config('request.jwt.claims',
      '{"role":"authenticated","app_metadata":{"role":"admin"}}', true);

    select count(*) into n from public.products where id = any (todos);
    r := r || array['Administrador: ve tambien lo oculto', (n = 3)::text];

    insert into public.categories (name, slug) values ('Nueva', 'prueba-' || gen_random_uuid());
    update public.product_variants set price = 2000 where product_id = p_ok;
    get diagnostics n = row_count;
    delete from public.products where id = p_oc;
    get diagnostics i = row_count;
    r := r || array['Administrador: crea, edita y borra', (n = 1 and i = 1)::text];

    -- Error a propósito: deshace todos los datos de mentira
    raise exception 'deshacer' using errcode = 'P0999';
  exception when sqlstate 'P0999' then
    null;
  end;

  for i in 1 .. array_length(r, 1) / 2 loop
    prueba    := r[i * 2 - 1];
    resultado := case when r[i * 2] = 'true' then 'OK' else 'FALLO' end;
    return next;
  end loop;
end;
$$;

select * from pg_temp.probar_rls();
