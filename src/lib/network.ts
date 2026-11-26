// Funciones para conocer el estado de la conexión a internet.

// Importa NetInfo, la librería que informa el estado de la red, y su tipo de estado.
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

// Escucha los cambios de conexión y avisa con true/false. Devuelve la función para dejar de escuchar.
export function subscribeNetwork(callback: (connected: boolean) => void) {
  // Registra un oyente que se ejecuta cada vez que cambia la conexión.
  return NetInfo.addEventListener((state: NetInfoState) => {
    // Hay conexión si el dispositivo está conectado y internet no está marcado como inaccesible.
    const connected = !!state.isConnected && state.isInternetReachable !== false;
    // Avisa a quien se suscribió si hay conexión (true) o no (false).
    callback(connected);
  });
}

// Consulta una sola vez si hay conexión a internet.
export async function isOnline() {
  // Pide a NetInfo el estado actual de la red.
  const state = await NetInfo.fetch();
  // Devuelve true si está conectado y tiene acceso a internet.
  return !!state.isConnected && state.isInternetReachable !== false;
}
