import { supabase } from '../supabaseconfig';

export const BUCKET = 'ficha-clinica';

export interface Archivo {
  name: string;
  path: string;
  mascota: string;
  size: number | null;
  createdAt: string | null;
  mimeType: string | null;
  url: string;
  esImagen: boolean;
}

export const esMimeImagen = (mimeType: string | null, name: string) => {
  if (mimeType?.startsWith('image/')) return true;
  return /\.(jpg|jpeg|png|gif|webp|bmp|heic)$/i.test(name);
};

export const formatearTamano = (bytes: number | null) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

export const limpiarNombre = (name: string) =>
  name
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '') || `archivo-${Date.now()}`;

export const carpetaDeMascota = (nombre: string) => `mascotas/${limpiarNombre(nombre)}`;

export const nombreVisibleMascota = (nombre: string) => limpiarNombre(nombre).replace(/_/g, ' ');

export const obtenerMascotaDePath = (path: string) => {
  const partes = path.split('/');
  if (partes.length >= 3 && partes[0] === 'mascotas') {
    return partes[1].replace(/_/g, ' ');
  }
  return 'Sin asignar';
};

const construirArchivo = (
  item: { name: string; metadata: unknown; created_at?: string | null },
  path: string
): Archivo => {
  const metadata = item.metadata as Record<string, any> | null;
  const mimeType = metadata?.mimetype ?? null;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);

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

export async function listarArchivos(prefijo = '', profundidad = 0): Promise<Archivo[]> {
  if (profundidad > 4) return [];

  const { data, error } = await supabase.storage.from(BUCKET).list(prefijo, {
    limit: 200,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  if (error) throw error;

  const resultado: Archivo[] = [];

  for (const item of data ?? []) {
    if (!item.name) continue;
    const path = prefijo ? `${prefijo}/${item.name}` : item.name;

    if (!item.id) {
      resultado.push(...(await listarArchivos(path, profundidad + 1)));
    } else {
      resultado.push(construirArchivo(item, path));
    }
  }

  return resultado;
}

export async function listarArchivosDeMascota(nombre: string): Promise<Archivo[]> {
  const carpeta = carpetaDeMascota(nombre);

  const { data, error } = await supabase.storage.from(BUCKET).list(carpeta, {
    limit: 200,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  if (error) throw error;

  return (data ?? [])
    .filter((item) => item.id && item.name)
    .map((item) => construirArchivo(item, `${carpeta}/${item.name}`));
}

export async function subirArchivo(params: {
  uri: string;
  nombreOriginal: string;
  mimeType: string | null;
  mascota?: string;
}): Promise<Archivo> {
  const { uri, nombreOriginal, mimeType, mascota } = params;
  const arrayBuffer = await fetch(uri).then((res) => res.arrayBuffer());
  const nombre = limpiarNombre(nombreOriginal);
  const carpeta = mascota?.trim() ? carpetaDeMascota(mascota) : 'general';
  const fileName = `${Date.now()}-${nombre}`;
  const path = `${carpeta}/${fileName}`;
  const contentType = mimeType ?? 'application/octet-stream';

  const { error } = await supabase.storage.from(BUCKET).upload(path, arrayBuffer, {
    contentType,
    upsert: false,
  });

  if (error) throw error;

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);

  return {
    name: fileName,
    path,
    mascota: mascota?.trim() ? nombreVisibleMascota(mascota) : 'Sin asignar',
    size: arrayBuffer.byteLength,
    createdAt: new Date().toISOString(),
    mimeType: contentType,
    url: data.publicUrl,
    esImagen: esMimeImagen(contentType, fileName),
  };
}

export async function eliminarArchivo(path: string): Promise<void> {
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) throw error;
}
