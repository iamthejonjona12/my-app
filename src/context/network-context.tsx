// Contexto de red: informa si hay conexión y el estado de sincronización de la cola sin conexión.

// Funciones de React para el contexto, efectos, memorizar valores y estado.
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
// Función para escuchar los cambios de red.
import { subscribeNetwork } from '../lib/network';
// Funciones para procesar la cola y escuchar cuántos pendientes hay.
import { processQueue, subscribeQueueCount } from '../lib/offline-queue';
// Hook para saber qué usuario tiene la sesión.
import { useAuth } from './auth-context';

// Estados posibles: sin conexión, sincronizando, con pendientes o todo sincronizado.
type SyncState = 'offline' | 'syncing' | 'pending' | 'synced';

interface NetworkContextValue {
  // true si hay internet.
  isOnline: boolean;
  // Número de operaciones sin sincronizar.
  pendingCount: number;
  // Estado general de sincronización.
  syncState: SyncState;
  // true mientras se envía la cola.
  syncing: boolean;
}

// Contexto con valores por defecto (conectado y sincronizado).
const NetworkContext = createContext<NetworkContextValue>({
  isOnline: true,
  pendingCount: 0,
  syncState: 'synced',
  syncing: false,
});

// Proveedor que vigila la conexión y procesa la cola de operaciones pendientes.
export function NetworkProvider({ children }: { children: React.ReactNode }) {
  // Usuario actual.
  const { user } = useAuth();
  // Cuenta del usuario (o "anonimo" si no hay).
  const account = user?.uid ?? 'anonimo';
  // Estado: hay conexión.
  const [isOnline, setIsOnline] = useState(true);
  // Estado: cantidad de pendientes.
  const [pendingCount, setPendingCount] = useState(0);
  // Estado: sincronizando.
  const [syncing, setSyncing] = useState(false);

  // Se suscribe a los cambios de conexión.
  useEffect(() => {
    // Cada cambio de red actualiza isOnline.
    const unsub = subscribeNetwork(setIsOnline);
    // Al desmontar deja de escuchar.
    return () => unsub();
  }, []);

  // Se suscribe al contador de operaciones pendientes de la cuenta actual.
  useEffect(() => {
    // Cada cambio en la cola actualiza pendingCount.
    const unsub = subscribeQueueCount(account, setPendingCount);
    // Al desmontar deja de escuchar.
    return () => unsub();
  }, [account]);

  // Cuando hay conexión (o cambian los pendientes) se envía la cola a Firebase.
  useEffect(() => {
    // Marca para no actualizar el estado si el componente se desmonta.
    let cancelled = false;
    const run = async () => {
      // Sin internet no hace nada.
      if (!isOnline) return;
      // Indica que empieza la sincronización.
      setSyncing(true);
      try {
        // Envía las operaciones pendientes a Firebase.
        await processQueue(account);
      } finally {
        // Al terminar quita el indicador (si sigue montado).
        if (!cancelled) setSyncing(false);
      }
    };
    // Ejecuta la sincronización.
    run();
    return () => {
      // Si el efecto se limpia, marca como cancelado.
      cancelled = true;
    };
  }, [isOnline, account, pendingCount]);

  // Calcula el estado de sincronización que se muestra al usuario.
  const syncState: SyncState = !isOnline
    // Sin internet: "offline".
    ? 'offline'
    : syncing
    // Enviando: "syncing".
    ? 'syncing'
    : pendingCount > 0
    // Con pendientes: "pending".
    ? 'pending'
    // Todo enviado: "synced".
    : 'synced';

  // Se memoriza el valor para no volver a renderizar a los hijos sin necesidad.
  const value = useMemo(
    () => ({ isOnline, pendingCount, syncState, syncing }),
    [isOnline, pendingCount, syncState, syncing]
  );

  // Comparte el estado de red con todos los componentes hijos.
  return <NetworkContext.Provider value={value}>{children}</NetworkContext.Provider>;
}

// Hook para leer el estado de red desde cualquier pantalla.
export const useNetwork = () => useContext(NetworkContext);
