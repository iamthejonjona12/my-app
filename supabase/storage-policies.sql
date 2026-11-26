-- Permisos (RLS) del bucket "ficha-clinica" para que la app pueda LISTAR y BORRAR fotos.
--
-- Problema: el bucket ya permite SUBIR (insert) y ver fotos por URL pública, pero no tenía
-- permiso de LECTURA (select) sobre storage.objects. Por eso Supabase acepta la subida
-- y, al pedir la lista, devuelve [] sin error: la galería, el historial y el contador
-- de fotos salen vacíos. Borrar también falla en silencio por la misma razón.
--
-- Cómo aplicarlo: Supabase → tu proyecto → SQL Editor → pega esto → Run.
--
-- Nota: la app entra con la clave pública (anon) porque la sesión es de Firebase,
-- así que estos permisos valen para cualquiera que tenga esa clave. El bucket ya es
-- público (cualquiera con la URL ve una foto), así que esto no expone el contenido,
-- pero sí permite listar los nombres de archivo y borrarlos.

-- Leer / listar archivos del bucket.
create policy "ficha-clinica: listar archivos"
on storage.objects for select
to anon, authenticated
using (bucket_id = 'ficha-clinica');

-- Borrar archivos del bucket (botón "Eliminar" de la galería).
create policy "ficha-clinica: borrar archivos"
on storage.objects for delete
to anon, authenticated
using (bucket_id = 'ficha-clinica');
