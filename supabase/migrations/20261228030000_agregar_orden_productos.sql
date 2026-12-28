-- =====================================================================
-- F2.4 - En Tu Salsa: columna para ordenar los productos
--
-- * sort_order = posición del producto DENTRO de su categoría (1, 2, 3...).
-- * Los permisos no cambian: la columna nueva queda cubierta por las
--   políticas que ya tiene la tabla products (F1.6).
-- =====================================================================

begin;

alter table public.products
  add column sort_order integer not null default 0;

commit;

-- Control: tiene que aparecer 1 fila (sort_order | integer | NO)
select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'products' and column_name = 'sort_order';
