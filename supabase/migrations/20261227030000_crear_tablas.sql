-- =====================================================================
-- F1.5 - En Tu Salsa: creación de tablas del catálogo
--
-- * Todas las tablas quedan con RLS ACTIVADO y SIN políticas: nadie puede
--   leer ni escribir desde la web hasta que creemos los permisos en F1.6.
-- * NO hay tablas de pedidos, clientes ni carritos (regla de oro #1).
-- * begin/commit: se crea todo o no se crea nada.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Categorías
-- ---------------------------------------------------------------------
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (trim(name) <> ''),
  slug        text not null unique,          -- nombre para la URL, ej. "pastas-artesanales"
  description text,
  image_path  text,                          -- ruta de la foto en Storage
  sort_order  integer not null default 0,
  is_active   boolean not null default true
);
alter table public.categories enable row level security;

-- ---------------------------------------------------------------------
-- 2. Productos
-- ---------------------------------------------------------------------
create table public.products (
  id           uuid primary key default gen_random_uuid(),
  legacy_id    text unique,                  -- código del sitio viejo, ej. "pi0"
  name         text not null check (trim(name) <> ''),
  description  text,
  -- restrict: no deja borrar una categoría que todavía tiene productos
  category_id  uuid not null references public.categories (id) on delete restrict,
  is_featured  boolean not null default false,
  is_published boolean not null default true -- false = "Ocultar"
);
alter table public.products enable row level security;
create index products_category_id_idx on public.products (category_id);

-- ---------------------------------------------------------------------
-- 3. Presentaciones (precio, estado y stock van acá)
-- ---------------------------------------------------------------------
create table public.product_variants (
  id             uuid primary key default gen_random_uuid(),
  product_id     uuid not null references public.products (id) on delete cascade,
  label          text not null check (trim(label) <> ''),  -- ej. "Finos - 1 kg"
  unit           text not null,                            -- texto libre: kg, bandeja, porción...
  price          numeric(12,2) not null check (price >= 0),
  availability   text not null default 'available'
                 check (availability in ('available', 'limited', 'out_of_stock', 'made_to_order')),
  stock_quantity integer check (stock_quantity >= 0),      -- vacío = no se controla cantidad
  is_active      boolean not null default true,
  sort_order     integer not null default 0,
  unique (id, product_id)                                  -- lo usa combo_items
);
alter table public.product_variants enable row level security;
create index product_variants_product_id_idx on public.product_variants (product_id);

-- ---------------------------------------------------------------------
-- 4. Imágenes de productos
-- ---------------------------------------------------------------------
create table public.product_images (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  storage_path text not null,
  sort_order   integer not null default 0,
  is_main      boolean not null default false
);
alter table public.product_images enable row level security;
create index product_images_product_id_idx on public.product_images (product_id);
-- Como máximo UNA imagen principal por producto
create unique index product_images_one_main_idx on public.product_images (product_id) where is_main;

-- ---------------------------------------------------------------------
-- 5. Combos fijos
-- ---------------------------------------------------------------------
create table public.combos (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (trim(name) <> ''),
  description  text,
  price        numeric(12,2) not null check (price >= 0),  -- precio propio del combo
  image_path   text,
  is_active    boolean not null default true,
  is_available boolean not null default true
);
alter table public.combos enable row level security;

-- ---------------------------------------------------------------------
-- 6. Componentes de cada combo
-- ---------------------------------------------------------------------
create table public.combo_items (
  id         uuid primary key default gen_random_uuid(),
  combo_id   uuid not null references public.combos (id) on delete cascade,
  product_id uuid not null,
  variant_id uuid not null,
  quantity   integer not null default 1 check (quantity > 0),
  -- La presentación tiene que ser de ese producto, y no se puede borrar
  -- mientras forme parte de un combo
  foreign key (variant_id, product_id)
    references public.product_variants (id, product_id) on delete restrict,
  unique (combo_id, variant_id)
);
alter table public.combo_items enable row level security;
create index combo_items_variant_id_idx on public.combo_items (variant_id, product_id);

-- ---------------------------------------------------------------------
-- 7. Promociones automáticas (enmienda E4)
--    pair_discount : categoría A + categoría B => % OFF en todo lo de ambas
--    quantity_price: desde min_quantity unidades => cada una a unit_price
-- ---------------------------------------------------------------------
create table public.promotions (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (trim(name) <> ''),
  type             text not null check (type in ('pair_discount', 'quantity_price')),
  is_active        boolean not null default true,
  -- 0=domingo, 1=lunes ... 6=sábado. Vacío = todos los días
  valid_days       smallint[] not null default '{}'
                   check (valid_days <@ array[0,1,2,3,4,5,6]::smallint[]),
  notice           text,                     -- aviso para el cliente
  -- Solo para pair_discount
  category_a_id    uuid references public.categories (id) on delete restrict,
  category_b_id    uuid references public.categories (id) on delete restrict,
  discount_percent numeric(5,2) check (discount_percent > 0 and discount_percent <= 100),
  -- Solo para quantity_price
  min_quantity     integer check (min_quantity >= 2),
  unit_price       numeric(12,2) check (unit_price >= 0),
  -- Cada tipo exige sus propios datos
  constraint promotions_rule_complete check (
    (type = 'pair_discount'
      and category_a_id is not null and category_b_id is not null
      and category_a_id <> category_b_id
      and discount_percent is not null
      and min_quantity is null and unit_price is null)
    or
    (type = 'quantity_price'
      and min_quantity is not null and unit_price is not null
      and category_a_id is null and category_b_id is null
      and discount_percent is null)
  )
);
alter table public.promotions enable row level security;
create index promotions_category_a_idx on public.promotions (category_a_id);
create index promotions_category_b_idx on public.promotions (category_b_id);

-- ---------------------------------------------------------------------
-- 8. Qué productos entran en una promo por cantidad (los 5 postres)
-- ---------------------------------------------------------------------
create table public.promotion_products (
  promotion_id uuid not null references public.promotions (id) on delete cascade,
  product_id   uuid not null references public.products (id) on delete cascade,
  primary key (promotion_id, product_id)
);
alter table public.promotion_products enable row level security;
create index promotion_products_product_id_idx on public.promotion_products (product_id);

-- ---------------------------------------------------------------------
-- 9. Configuración del local (una sola fila, siempre id = 1)
-- ---------------------------------------------------------------------
create table public.store_settings (
  id                   smallint primary key default 1 check (id = 1),
  name                 text not null default 'En Tu Salsa',
  whatsapp             text,
  instagram            text,
  address              text,
  welcome_title        text,
  welcome_text         text,
  cover_path           text,
  timezone             text not null default 'America/Argentina/Buenos_Aires',
  currency             text not null default 'ARS',
  manual_status        text not null default 'auto'
                       check (manual_status in ('auto', 'open', 'closed')),
  promo_banner_text    text,
  promo_banner_active  boolean not null default false,
  made_to_order_notice text
);
alter table public.store_settings enable row level security;

-- ---------------------------------------------------------------------
-- 10. Horarios (varias filas por día = varios turnos)
-- ---------------------------------------------------------------------
create table public.business_hours (
  id          uuid primary key default gen_random_uuid(),
  day_of_week smallint not null check (day_of_week between 0 and 6),  -- 0=domingo ... 6=sábado
  open_time   time not null,
  close_time  time not null,
  is_enabled  boolean not null default true,
  check (close_time > open_time),
  unique (day_of_week, open_time)
);
alter table public.business_hours enable row level security;

commit;
