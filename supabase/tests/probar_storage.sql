-- =====================================================================
-- Prueba de permisos de Storage (F1.7). Se corre en el SQL Editor.
-- Prueba como visitante / cuenta común / administrador y DESHACE todo:
-- no deja nada guardado.
-- Resultado esperado: 8 filas, todas con OK.
-- =====================================================================

create or replace function pg_temp.probar_storage()
returns table (prueba text, resultado text)
language plpgsql
as $$
declare
  r    text[] := '{}';
  foto text := 'prueba-' || gen_random_uuid() || '.webp';
  n    integer;
  i    integer;
begin
  begin
    select count(*) into n from storage.buckets
      where id = 'catalogo' and public
        and file_size_limit = 2097152
        and allowed_mime_types = array['image/webp'];
    r := r || array['Bucket: publico, solo WebP, maximo 2 MB', (n = 1)::text];

    select count(*) into n from pg_class
      where oid = 'storage.objects'::regclass and relrowsecurity;
    r := r || array['Storage: RLS activado', (n = 1)::text];

    insert into storage.objects (bucket_id, name) values ('catalogo', foto);

    -- ---------- Visitante sin cuenta ----------
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;

    select count(*) into n from storage.objects where bucket_id = 'catalogo';
    r := r || array['Visitante: NO puede listar archivos', (n = 0)::text];

    begin
      insert into storage.objects (bucket_id, name) values ('catalogo', 'anon-' || foto);
      r := r || array['Visitante: NO puede subir', 'false'];
    exception when insufficient_privilege then
      r := r || array['Visitante: NO puede subir', 'true'];
    end;

    -- ---------- Cuenta común (con sesión, pero no es admin) ----------
    set local role authenticated;
    perform set_config('request.jwt.claims',
      '{"role":"authenticated","app_metadata":{},"user_metadata":{"role":"admin"}}', true);

    begin
      insert into storage.objects (bucket_id, name) values ('catalogo', 'comun-' || foto);
      r := r || array['Cuenta comun: NO puede subir', 'false'];
    exception when insufficient_privilege then
      r := r || array['Cuenta comun: NO puede subir', 'true'];
    end;

    update storage.objects set metadata = '{}' where bucket_id = 'catalogo' and name = foto;
    get diagnostics n = row_count;
    r := r || array['Cuenta comun: NO puede reemplazar', (n = 0)::text];

    -- ---------- Administrador ----------
    perform set_config('request.jwt.claims',
      '{"role":"authenticated","app_metadata":{"role":"admin"}}', true);

    begin
      insert into storage.objects (bucket_id, name) values ('catalogo', 'admin-' || foto);
      update storage.objects set metadata = '{}' where bucket_id = 'catalogo' and name = foto;
      get diagnostics n = row_count;
      r := r || array['Administrador: sube y reemplaza', (n = 1)::text];
    exception when insufficient_privilege then
      r := r || array['Administrador: sube y reemplaza', 'false'];
    end;

    begin
      insert into storage.objects (bucket_id, name) values ('otro-bucket', foto);
      r := r || array['Administrador: solo en el bucket catalogo', 'false'];
    exception
      when insufficient_privilege then
        r := r || array['Administrador: solo en el bucket catalogo', 'true'];
      when foreign_key_violation then
        r := r || array['Administrador: solo en el bucket catalogo', 'false'];
    end;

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

select * from pg_temp.probar_storage();
