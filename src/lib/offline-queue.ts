// Cola de operaciones sin conexión.
// Cuando no hay internet, las escrituras a Firebase se guardan en AsyncStorage
// y se envían automáticamente cuando vuelve la conexión.

// AsyncStorage: almacenamiento local persistente del teléfono.
import AsyncStorage from '@react-native-async-storage/async-storage';
// Funciones de Firebase para escribir (set), agregar (push), borrar (remove) y actualizar (update).
import { ref, set, push, remove, update } from 'firebase/database';
// Instancia de la base de datos de Firebase.
import database from '../firebaseConfig';
// Función que dice si hay internet.
import { isOnline } from './network';

// Tipos de operaciones pendientes que se pueden guardar en la cola.
export type PendingOp =
  // Operación "set": reemplaza el valor en la ruta.
  | { id: string; type: 'set'; path: string; value: any; createdAt: number }
  // Operación "push": agrega un elemento nuevo con id automático.
  | { id: string; type: 'push'; path: string; value: any; createdAt: number }
  // Operación "remove": borra la ruta (no necesita valor).
  | { id: string; type: 'remove'; path: string; createdAt: number }
  // Operación "update": modifica solo algunos campos.
  | { id: string; type: 'update'; path: string; value: any; createdAt: number };

// Prefijo de la clave en AsyncStorage (una cola por cuenta).
const KEY_PREFIX = 'offline_queue:';
// Evita procesar la cola dos veces al mismo tiempo.
let processing = false;
// Funciones que reciben el número de operaciones pendientes cuando cambia.
const listeners = new Set<(count: number) => void>();

// Clave de AsyncStorage para la cola de una cuenta.
function keyFor(account: string) {
  // Arma la clave, por ejemplo "offline_queue:abc123".
  return `${KEY_PREFIX}${account || 'anonimo'}`;
}



// Permite escuchar cuántas operaciones hay pendientes en la cola.
export function subscribeQueueCount(_account: string, cb: (count: number) => void) {
  // Agrega la función a la lista de oyentes.
  listeners.add(cb);
  // Le envía de inmediato el total actual de pendientes (0 si hay error).
  getQueue(_account).then((q) => cb(q.length)).catch(() => cb(0));
  // Devuelve una función para dejar de escuchar.
  return () => {
    // Quita la función de la lista de oyentes.
    listeners.delete(cb);
  };
}

// Lee la cola guardada en AsyncStorage.
async function getQueue(account: string): Promise<PendingOp[]> {
  // Lee el texto guardado de la cola.
  const raw = await AsyncStorage.getItem(keyFor(account));
  // Si no hay nada guardado, la cola está vacía.
  if (!raw) return [];
  try {
    // Convierte el texto JSON a un objeto.
    const parsed = JSON.parse(raw);
    // Solo acepta el resultado si es una lista.
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    // Si el JSON está dañado, devuelve una cola vacía.
    return [];
  }
}

// Guarda la cola y avisa a los oyentes del nuevo total.
async function saveQueue(account: string, queue: PendingOp[]) {
  // Guarda la cola como texto JSON.
  await AsyncStorage.setItem(keyFor(account), JSON.stringify(queue));
  // Avisa a todos los oyentes cuántas operaciones quedan.
  listeners.forEach((l) => l(queue.length));
}

// Genera un id único para cada operación.
function makeId() {
  // Combina la fecha actual con un texto aleatorio para que el id no se repita.
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

// Agrega una operación al final de la cola.
async function enqueue(
  account: string,
  op: Omit<PendingOp, 'id' | 'createdAt'>
) {
  // Lee la cola actual.
  const queue = await getQueue(account);
  // Crea la operación con su id y la fecha de creación.
  const item = { ...op, id: makeId(), createdAt: Date.now() } as PendingOp;
  // La agrega al final de la cola.
  queue.push(item);
  // Guarda la cola actualizada.
  await saveQueue(account, queue);
  // Devuelve la operación creada.
  return item;
}

// Envía a Firebase las operaciones pendientes, en orden, mientras haya conexión.
// Si alguna falla se detiene y se reintentará más tarde.
export async function processQueue(account: string) {
  // Si ya se está procesando, no hace nada.
  if (processing) return;
  // Si no hay internet, no hace nada.
  if (!(await isOnline())) return;
  // Marca que se está procesando.
  processing = true;
  try {
    // Lee la cola pendiente.
    let queue = await getQueue(account);
    // Repite mientras queden operaciones.
    while (queue.length > 0) {
      // Si se pierde la conexión, se detiene.
      if (!(await isOnline())) break;
      // Toma la primera operación y deja el resto.
      const [op, ...rest] = queue;
      try {
        // Ejecuta en Firebase la operación según su tipo.
        if (op.type === 'set') {
          await set(ref(database, op.path), op.value);
        } else if (op.type === 'push') {
          await push(ref(database, op.path), op.value);
        } else if (op.type === 'remove') {
          await remove(ref(database, op.path));
        } else if (op.type === 'update') {
          await update(ref(database, op.path), op.value);
        }
        // Si salió bien, la quita de la cola.
        queue = rest;
        // Guarda la cola sin esa operación.
        await saveQueue(account, queue);
      } catch {
        // Si falló, se detiene para reintentar después.
        break;
      }
    }
  } finally {
    // Pase lo que pase, al terminar se libera la marca de procesamiento.
    processing = false;
  }
}

// Intenta escribir en Firebase; si no hay conexión o falla, guarda la operación en la cola.
async function tryOrQueue<T extends 'set' | 'push' | 'remove' | 'update'>(
  account: string,
  type: T,
  path: string,
  value?: any
) {
  // Si hay internet intenta escribir directamente en Firebase.
  if (await isOnline()) {
    try {
      // Ejecuta la operación correspondiente al tipo.
      if (type === 'set') await set(ref(database, path), value);
      else if (type === 'push') await push(ref(database, path), value);
      else if (type === 'remove') await remove(ref(database, path));
      else if (type === 'update') await update(ref(database, path), value);
      // Se escribió bien: no quedó en la cola.
      return { queued: false };
    } catch {
      // queue below
    }
  }
  // Sin internet o con error: guarda la operación en la cola (remove no lleva valor).
  if (type === 'remove') {
    await enqueue(account, { type, path } as any);
  } else {
    await enqueue(account, { type, path, value } as any);
  }
  // Indica que la operación quedó pendiente.
  return { queued: true };
}

// Atajos para cada tipo de operación (set, push, remove, update) con soporte sin conexión.
export function queuedSet(account: string, path: string, value: any) {
  // Guarda (reemplaza) un valor.
  return tryOrQueue(account, 'set', path, value);
}

export function queuedPush(account: string, path: string, value: any) {
  // Agrega un elemento nuevo a una lista.
  return tryOrQueue(account, 'push', path, value);
}

export function queuedRemove(account: string, path: string) {
  // Borra un valor.
  return tryOrQueue(account, 'remove', path);
}

export function queuedUpdate(account: string, path: string, value: any) {
  // Actualiza algunos campos de un valor.
  return tryOrQueue(account, 'update', path, value);
}

// Devuelve cuántas operaciones quedan pendientes.
export async function getPendingCount(account: string) {
  // Lee la cola.
  const q = await getQueue(account);
  // Devuelve el número de operaciones.
  return q.length;
}
