-- =====================================================================
-- F1.7 - En Tu Salsa: bucket de imágenes y sus permisos
--
-- * Cualquiera puede VER una foto si tiene su dirección (URL).
-- * Solo el administrador puede subir, reemplazar, borrar y listar fotos.
-- * begin/commit: se aplica todo o no se aplica nada.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. El bucket (la "carpeta" de fotos en Supabase)
--    public             = las fotos se ven por URL, sin iniciar sesión
--    file_size_limit    = máximo por archivo, en bytes (2 MB)
--    allowed_mime_types = solo acepta WebP
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('catalogo', 'catalogo', true, 2097152, array['image/webp']);

-- ---------------------------------------------------------------------
-- 2. Permisos sobre los archivos
--    Supabase ya trae RLS activado en storage.objects: lo que no se
--    permite acá, queda prohibido.
--    No hay política de lectura para visitantes a propósito: para ver
--    una foto por URL no hace falta, y así nadie puede pedir la lista
--    completa de archivos.
-- ---------------------------------------------------------------------
create policy "Catalogo: administrador total" on storage.objects
  for all to authenticated
  using (bucket_id = 'catalogo' and (select public.is_admin()))
  with check (bucket_id = 'catalogo' and (select public.is_admin()));

commit;
