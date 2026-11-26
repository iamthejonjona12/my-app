// Manejo de archivos multimedia (fotos y documentos) en Supabase Storage,
// con un índice en Firebase para poder listarlos.
// Los archivos se organizan por cuenta y por mascota: usuarios/{uid}/mascotas/{nombre}/archivo.

// Cliente de Supabase.
import { supabase } from '../supabaseconfig';
// Función que devuelve la cuenta (uid) activa.
import { obtenerCuentaActual } from './account-paths';
// Funciones de Firebase Realtime Database para el índice de archivos.
import { get, push, ref, remove } from 'firebase/database';
// Instancia de la base de datos de Firebase.
import { database } from '../firebaseConfig';

// Nombre del bucket de Supabase donde se guardan los archivos.
export const BUCKET = 'ficha-clinica';

/** Las rutas que maneja la app son relativas a la cuenta activa. */
// Recibe una ruta relativa y le antepone la carpeta de la cuenta.
const rutaEnCuenta = (ruta: string) =>
  // Quita las barras "/" del inicio de la ruta.
  `usuarios/${obtenerCuentaActual()}/${ruta.replace(/^\/+/, '')}`;

// Información de un archivo que la app muestra en pantalla.
export interface Archivo {
  // Nombre del archivo.
  name: string;
  // Ruta relativa dentro de la cuenta.
  path: string;
  // Nombre de la mascota a la que pertenece.
  mascota: string;
  // Tamaño en bytes (null si no se conoce).
  size: number | null;
  // Fecha de creación.
  createdAt: string | null;
  // Tipo de archivo (por ejemplo image/jpeg).
  mimeType: string | null;
  // URL pública para verlo o descargarlo.
  url: string;
  // Indica si es una imagen.
  esImagen: boolean;
}

// Indica si un archivo es una imagen según su tipo MIME o su extensión.
export const esMimeImagen = (mimeType: string | null, name: string) => {
  // Si el tipo empieza con "image/", es imagen.
  if (mimeType?.startsWith('image/')) return true;
  // Si no, revisa la extensión del nombre.
  return /\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i.test(name);
};

// Convierte un tamaño en bytes a texto legible (B, KB, MB).
export const formatearTamano = (bytes: number | null) => {
  // Sin tamaño devuelve texto vacío.
  if (!bytes) return '';
  // Menos de 1 KB: en bytes.
  if (bytes < 1024) return `${bytes} B`;
  // Menos de 1 MB: en kilobytes con un decimal.
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  // Si no, en megabytes con un decimal.
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// Quita acentos y caracteres especiales para usar el nombre en una ruta.
export const limpiarNombre = (name: string) =>
  name
    // Quita espacios al inicio y al final.
    .trim()
    // Separa las letras de sus acentos.
    .normalize('NFD')
    // Elimina los acentos.
    .replace(/[\u0300-\u036f]/g, '')
    // Cambia cualquier carácter raro por "_".
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    // Quita "_" del inicio y del final; si queda vacío usa un nombre automático.
    .replace(/^_+|_+$/g, '') || `archivo-${Date.now()}`;

// Carpeta donde se guardan los archivos de una mascota.
export const carpetaDeMascota = (nombre: string) => `mascotas/${limpiarNombre(nombre)}`;

// Nombre de la mascota tal como se muestra (guiones bajos -> espacios).
export const nombreVisibleMascota = (nombre: string) => limpiarNombre(nombre).replace(/_/g, ' ');

// Extrae el nombre de la mascota a partir de la ruta del archivo.
export const obtenerMascotaDePath = (path: string) => {
  // Divide la ruta por "/".
  const partes = path.split('/');
  // Si la ruta es "mascotas/<nombre>/archivo", toma el nombre.
  if (partes.length >= 3 && partes[0] === 'mascotas') {
    return partes[1].replace(/_/g, ' ');
  }
  // Si no, el archivo no pertenece a ninguna mascota.
  return 'Sin asignar';
};

// Arma el objeto Archivo a partir del elemento que devuelve Supabase.
const construirArchivo = (
  item: { name: string; metadata: unknown; created_at?: string | null },
  path: string
): Archivo => {
  // Metadatos del archivo que da Supabase.
  const metadata = item.metadata as Record<string, any> | null;
  // Tipo de archivo.
  const mimeType = metadata?.mimetype ?? null;
  // Obtiene la URL pública del archivo.
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(rutaEnCuenta(path));

  // Devuelve el objeto con toda la información.
  return {
    name: item.name,
    path,
    mascota: obtenerMascotaDePath(path),
    size: typeof metadata?.size === 'number' ? metadata.size : null,
    createdAt: item.created_at ?? null,
    mimeType,
    url: data.publicUrl,
    esImagen: esMimeImagen(mimeType, item.name),
  };
};

// ---------------------------------------------------------------------------
// Índice de archivos en Firebase.
// Supabase guarda los archivos, pero su función de "listar" devuelve la lista vacía
// en este proyecto. Por eso, al subir un archivo se guarda también un registro en
// Firebase (usuarios/{uid}/archivos) y las pantallas leen la lista desde ahí.
// ---------------------------------------------------------------------------

// Datos que se guardan en Firebase por cada archivo subido.
interface RegistroArchivo {
  path: string;
  name: string;
  mimeType: string | null;
  size: number | null;
  createdAt: string | null;
}

// Referencia a la lista de archivos de la cuenta activa en Firebase.
const refIndice = () => ref(database, `usuarios/${obtenerCuentaActual()}/archivos`);

// Convierte un registro de Firebase en un Archivo con su URL pública de Supabase.
const archivoDesdeRegistro = (registro: RegistroArchivo): Archivo => {
  // URL pública del archivo en Supabase.
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(rutaEnCuenta(registro.path));
  return {
    name: registro.name,
    path: registro.path,
    mascota: obtenerMascotaDePath(registro.path),
    size: registro.size ?? null,
    createdAt: registro.createdAt ?? null,
    mimeType: registro.mimeType ?? null,
    url: data.publicUrl,
    esImagen: esMimeImagen(registro.mimeType ?? null, registro.name),
  };
};

// Lee de Firebase los registros (con su id) de los archivos de la cuenta.
async function leerRegistros(): Promise<{ id: string; registro: RegistroArchivo }[]> {
  // Pide los datos una vez.
  const snapshot = await get(refIndice());
  // Objeto { id: registro } o null si no hay nada.
  const data = snapshot.val() as Record<string, RegistroArchivo> | null;
  // Lo convierte en lista, descartando registros sin ruta.
  return Object.entries(data ?? {})
    .filter(([, registro]) => registro && typeof registro.path === 'string')
    .map(([id, registro]) => ({ id, registro }));
}

// Lista los archivos guardados en el índice de Firebase (vacía si falla).
async function listarDesdeIndice(): Promise<Archivo[]> {
  try {
    return (await leerRegistros()).map(({ registro }) => archivoDesdeRegistro(registro));
  } catch (error) {
    // Si Firebase falla, se sigue solo con lo que dé Supabase.
    console.error('Error al leer el índice de archivos:', error);
    return [];
  }
}

// Lista los archivos directamente desde Supabase de forma recursiva (máximo 4 niveles).
async function listarDesdeStorage(prefijo = '', profundidad = 0): Promise<Archivo[]> {
  // Límite de profundidad para no recorrer carpetas infinitamente.
  if (profundidad > 4) return [];

  // Pide a Supabase la lista de la carpeta, hasta 200 elementos, más nuevos primero.
  const { data, error } = await supabase.storage.from(BUCKET).list(rutaEnCuenta(prefijo), {
    limit: 200,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  // Si Supabase da error, se lanza.
  if (error) throw error;

  // Lista donde se juntan los archivos encontrados.
  const resultado: Archivo[] = [];

  // Recorre cada elemento de la carpeta.
  for (const item of data ?? []) {
    // Ignora elementos sin nombre.
    if (!item.name) continue;
    // Arma la ruta del elemento.
    const path = prefijo ? `${prefijo}/${item.name}` : item.name;

    // Los elementos sin id son carpetas: se recorren por dentro.
    if (!item.id) {
      resultado.push(...(await listarDesdeStorage(path, profundidad + 1)));
    } else {
      // Es un archivo: lo agrega al resultado.
      resultado.push(construirArchivo(item, path));
    }
  }

  // Devuelve todos los archivos encontrados.
  return resultado;
}

// Lista todos los archivos de la cuenta (o solo los que están dentro de "prefijo").
// Junta el índice de Firebase con lo que devuelva Supabase, sin repetir.
export async function listarArchivos(prefijo = '', _profundidad = 0): Promise<Archivo[]> {
  // Prefijo sin barras al inicio ni al final.
  const base = prefijo.replace(/^\/+|\/+$/g, '');
  // Consulta Firebase y Supabase a la vez; si Supabase falla se ignora.
  const [indice, storage] = await Promise.all([
    listarDesdeIndice(),
    listarDesdeStorage(base).catch((error) => {
      console.error('Error al listar archivos en Supabase:', error);
      return [] as Archivo[];
    }),
  ]);

  // Une ambas listas usando la ruta como clave (sin duplicados).
  const porRuta = new Map<string, Archivo>();
  for (const archivo of [...storage, ...indice]) {
    // Si hay prefijo, solo se quedan los archivos de esa carpeta.
    if (base && !archivo.path.startsWith(`${base}/`)) continue;
    porRuta.set(archivo.path, archivo);
  }

  // Devuelve la lista ordenada del más nuevo al más viejo.
  return [...porRuta.values()].sort((a, b) =>
    (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
  );
}

// Lista los archivos de una mascota concreta (comparando el nombre ya normalizado).
export async function listarArchivosDeMascota(nombre: string): Promise<Archivo[]> {
  // Todos los archivos de todas las mascotas.
  const todas = await listarArchivos('mascotas');
  // Nombre buscado ya limpio y en minúsculas.
  const objetivo = limpiarNombre(nombre).toLowerCase();
  // Se queda con los archivos cuya carpeta coincide con la mascota.
  return todas.filter((archivo) => {
    const partes = archivo.path.split('/');
    return partes.length >= 3 && limpiarNombre(partes[1]).toLowerCase() === objetivo;
  });
}

// Sube un archivo local a Supabase dentro de la carpeta de la mascota (o "general")
// y lo registra en Firebase para que aparezca en las listas.
export async function subirArchivo(params: {
  uri: string;
  nombreOriginal: string;
  mimeType: string | null;
  mascota?: string;
}): Promise<Archivo> {
  // Saca los datos recibidos.
  const { uri, nombreOriginal, mimeType, mascota } = params;
  // Lee el archivo local como datos binarios.
  const arrayBuffer = await fetch(uri).then((res) => res.arrayBuffer());
  // Limpia el nombre del archivo.
  const nombre = limpiarNombre(nombreOriginal);
  // Si hay mascota usa su carpeta; si no, la carpeta "general".
  const carpeta = mascota?.trim() ? carpetaDeMascota(mascota) : 'general';
  // Se antepone la fecha para que el nombre del archivo sea único.
  const fileName = `${Date.now()}-${nombre}`;
  // Ruta completa del archivo.
  const path = `${carpeta}/${fileName}`;
  // Tipo de archivo (genérico si no se conoce).
  const contentType = mimeType ?? 'application/octet-stream';

  // Sube el archivo a Supabase (sin reemplazar uno existente).
  const { error } = await supabase.storage.from(BUCKET).upload(rutaEnCuenta(path), arrayBuffer, {
    contentType,
    upsert: false,
  });

  // Si hay error, se lanza.
  if (error) throw error;

  // Registro que se guarda en Firebase.
  const registro: RegistroArchivo = {
    path,
    name: fileName,
    mimeType: contentType,
    size: arrayBuffer.byteLength,
    createdAt: new Date().toISOString(),
  };

  try {
    // Guarda el registro en usuarios/{uid}/archivos con un id automático.
    await push(refIndice(), registro);
  } catch (errorIndice) {
    // El archivo ya está subido; solo se avisa en consola si falla el registro.
    console.error('No se pudo registrar el archivo en Firebase:', errorIndice);
  }

  // Devuelve la información del archivo recién subido.
  return {
    ...archivoDesdeRegistro(registro),
    mascota: mascota?.trim() ? nombreVisibleMascota(mascota) : 'Sin asignar',
  };
}

// Elimina un archivo del bucket y su registro en Firebase.
export async function eliminarArchivo(path: string): Promise<void> {
  // Pide a Supabase borrar el archivo.
  const { error } = await supabase.storage.from(BUCKET).remove([rutaEnCuenta(path)]);
  // Si hay error, se lanza.
  if (error) throw error;

  // Borra de Firebase los registros con esa ruta para que deje de aparecer en la app.
  const registros = await leerRegistros();
  await Promise.all(
    registros
      .filter(({ registro }) => registro.path === path)
      .map(({ id }) => remove(ref(database, `usuarios/${obtenerCuentaActual()}/archivos/${id}`)))
  );
}
