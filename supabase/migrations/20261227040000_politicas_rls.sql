-- =====================================================================
-- F1.6 - En Tu Salsa: permisos (políticas RLS)
--
-- * Visitante sin cuenta: solo LEE lo que está activo/publicado.
-- * Administrador: lee y escribe todo.
-- * Una cuenta cualquiera que NO sea el administrador: igual que un visitante.
-- * begin/commit: se aplica todo o no se aplica nada.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. ¿Quién es el administrador?
--    El usuario que tiene la marca role = "admin" en su app_metadata.
--    Esa marca solo se pone desde Supabase (F1.8): nadie puede
--    ponérsela a sí mismo desde la web.
-- ---------------------------------------------------------------------
create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

revoke execute on function public.is_admin() from public, anon;
grant  execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------
-- 2. Permisos generales (primera barrera)
--    El visitante (anon) solo puede leer. Las políticas de abajo deciden
--    QUÉ filas ve cada uno.
-- ---------------------------------------------------------------------
revoke all on
  public.categories, public.products, public.product_variants,
  public.product_images, public.combos, public.combo_items,
  public.promotions, public.promotion_products,
  public.store_settings, public.business_hours
from anon, authenticated;

grant select on
  public.categories, public.products, public.product_variants,
  public.product_images, public.combos, public.combo_items,
  public.promotions, public.promotion_products,
  public.store_settings, public.business_hours
to anon, authenticated;

grant insert, update, delete on
  public.categories, public.products, public.product_variants,
  public.product_images, public.combos, public.combo_items,
  public.promotions, public.promotion_products,
  public.store_settings, public.business_hours
to authenticated;

-- ---------------------------------------------------------------------
-- 3. Lectura pública: solo lo activo/publicado
-- ---------------------------------------------------------------------
create policy "Lectura publica" on public.categories
  for select to anon, authenticated
  using (is_active);

-- Un producto se ve si está publicado Y su categoría está activa
create policy "Lectura publica" on public.products
  for select to anon, authenticated
  using (
    is_published
    and exists (
      select 1 from public.categories c
      where c.id = products.category_id and c.is_active
    )
  );

-- Presentaciones e imágenes: solo si se puede ver su producto.
-- (La consulta a products ya pasa por la política de arriba.)
create policy "Lectura publica" on public.product_variants
  for select to anon, authenticated
  using (
    is_active
    and exists (select 1 from public.products p where p.id = product_variants.product_id)
  );

create policy "Lectura publica" on public.product_images
  for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_images.product_id)
  );

create policy "Lectura publica" on public.combos
  for select to anon, authenticated
  using (is_active);

create policy "Lectura publica" on public.combo_items
  for select to anon, authenticated
  using (
    exists (select 1 from public.combos c where c.id = combo_items.combo_id)
  );

create policy "Lectura publica" on public.promotions
  for select to anon, authenticated
  using (is_active);

create policy "Lectura publica" on public.promotion_products
  for select to anon, authenticated
  using (
    exists (select 1 from public.promotions p where p.id = promotion_products.promotion_id)
  );

-- Datos del local: todo es información pública (WhatsApp, dirección...)
create policy "Lectura publica" on public.store_settings
  for select to anon, authenticated
  using (true);

create policy "Lectura publica" on public.business_hours
  for select to anon, authenticated
  using (is_enabled);

-- ---------------------------------------------------------------------
-- 4. Administrador: lee y escribe todo, también lo oculto
--    using      = qué filas puede ver, cambiar o borrar
--    with check = qué filas puede guardar
-- ---------------------------------------------------------------------
create policy "Administrador total" on public.categories
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.products
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.product_variants
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.product_images
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.combos
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.combo_items
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.promotions
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.promotion_products
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.store_settings
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Administrador total" on public.business_hours
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

commit;
