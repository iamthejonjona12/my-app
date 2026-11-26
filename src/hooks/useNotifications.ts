// Notificaciones: permisos, token push de Expo, notificaciones locales y listeners.

// Hooks de React para efectos y estado.
import { useEffect, useState } from 'react';
// Platform: sistema operativo. Alert: ventanas de aviso.
import { Platform, Alert } from 'react-native';
// Módulo de notificaciones de Expo.
import * as Notifications from 'expo-notifications';
// Información del dispositivo (por ejemplo, si es un teléfono real).
import * as Device from 'expo-device';
// Información de la app de Expo (por ejemplo, si corre en Expo Go).
import Constants from 'expo-constants';
// Autenticación de Firebase, para saber el usuario actual.
import { auth } from '../firebaseConfig';
// Funciones para escribir en la base de datos.
import { ref, set } from 'firebase/database';
// Instancia de la base de datos de Firebase.
import database from '../firebaseConfig';

// Instancia del módulo de notificaciones (null en Expo Go, donde no está disponible).
let NotificationsInstance: any = null;
// true si la app se ejecuta dentro de Expo Go.
const isExpoGo = Constants.appOwnership === 'expo';

// Fuera de Expo Go intenta cargar el módulo de notificaciones.
if (!isExpoGo) {
  try {
    // Carga el módulo en tiempo de ejecución.
    NotificationsInstance = require('expo-notifications');
  } catch (e) {
    // Si no se puede cargar, lo avisa en la consola.
    console.log('expo-notifications no disponible');
  }
}

// Handler de notificaciones entrantes
NotificationsInstance?.setNotificationHandler?.({
  // Decide cómo se muestra una notificación cuando llega con la app abierta.
  handleNotification: async () => ({
    // Reproduce sonido.
    shouldPlaySound: true,
    // Actualiza el número en el icono de la app.
    shouldSetBadge: true,
    // Muestra el aviso en la parte superior.
    shouldShowBanner: true,
    // La deja en la lista de notificaciones.
    shouldShowList: true,
  }),
});

/**
 * Registra el dispositivo para recibir notificaciones push.
 * Retorna el Expo Push Token o null si no se pudo obtener.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  // Si no hay módulo de notificaciones, no se puede registrar.
  if (!NotificationsInstance) {
    console.log('expo-notifications no disponible');
    return null;
  }

  // Solo en dispositivos físicos (no emuladores)
  // Si es un emulador, avisa y no continúa.
  if (!Device.isDevice) {
    alert('Debes usar un dispositivo físico para obtener el token push');
    return null;
  }

  // 1. Verificar el estatus actual de los permisos
  // Consulta si ya hay permiso para notificaciones.
  const { status: existingStatus } = await NotificationsInstance.getPermissionsAsync();
  // Guarda el estado del permiso.
  let finalStatus = existingStatus;

  // 2. Si no hay permisos concedidos, solicitarlos
  if (existingStatus !== 'granted') {
    // Pide permiso al usuario.
    const { status } = await NotificationsInstance.requestPermissionsAsync();
    // Actualiza el estado con la respuesta.
    finalStatus = status;
  }

  // Si el usuario no dio permiso, avisa y no continúa.
  if (finalStatus !== 'granted') {
    alert('¡Se necesitan permisos para las notificaciones push!');
    return null;
  }

  // 3. Obtener el token de Expo
  // Pide a Expo el token push del dispositivo.
  const tokenData = await NotificationsInstance.getExpoPushTokenAsync({
    // projectId: 'tu-project-id-aqui' // Descomenta si usas EAS Build
  });

  // Saca el texto del token.
  const token = tokenData.data;
  // Muestra el token en la consola.
  console.log("MI EXPO PUSH TOKEN:", token);
  // Devuelve el token.
  return token;
}

/**
 * Guarda el push token en Firebase Realtime Database
 */
export async function savePushTokenToFirebase(token: string) {
  // Usuario con sesión activa.
  const user = auth.currentUser;
  // Si no hay usuario, no guarda nada.
  if (!user) return;
  try {
    // Guarda el token en "pushTokens/<uid>".
    await set(ref(database, `pushTokens/${user.uid}`), {
      // El token.
      token,
      // Sistema operativo del dispositivo.
      platform: Platform.OS,
      // Fecha de la última actualización.
      updatedAt: Date.now(),
    });
  } catch (error) {
    // Si falla, lo muestra en la consola.
    console.log('Error guardando push token:', error);
  }
}

// Envía una notificación push de prueba usando el servicio de Expo.
export async function sendPushNotification(expoPushToken: string) {
  // Mensaje de prueba a enviar.
  const message = {
    // Token del dispositivo que recibe la notificación.
    to: expoPushToken,
    // Sonido por defecto.
    sound: 'default',
    // Título de la notificación.
    title: 'Original Title',
    // Texto de la notificación.
    body: 'And here is the body!',
    // Datos extra que viajan con la notificación.
    data: { someData: 'goes here' },
  };

  // Envía el mensaje al servidor de notificaciones de Expo.
  await fetch('https://exp.host/--/api/v2/push/send', {
    // Se envía con el método POST.
    method: 'POST',
    // Cabeceras que indican que se envía y recibe JSON.
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    // Convierte el mensaje a texto JSON.
    body: JSON.stringify(message),
  });
}

/**
 * Configura notificaciones locales y registra push token automáticamente
 */
export async function setupLocalNotifications() {
  // En Expo Go o sin módulo no se pueden configurar.
  if (isExpoGo || !NotificationsInstance) return false;

  try {
    // Indica cómo mostrar las notificaciones con la app abierta.
    NotificationsInstance.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    // En Android crea el canal "default" con máxima importancia, vibración y color.
    if (Platform.OS === 'android') {
      await NotificationsInstance.setNotificationChannelAsync('default', {
        name: 'default',
        importance: NotificationsInstance.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#570707',
      });
    }
    // Pide permiso al usuario.
    const { status } = await NotificationsInstance.requestPermissionsAsync();
    // Devuelve true si el permiso fue concedido.
    return status === 'granted';
  } catch (error) {
    // Si falla, lo muestra en la consola y devuelve false.
    console.log('Notificaciones no disponibles:', (error as Error).message);
    return false;
  }
}

// Programa una notificación local que aparece después de unos segundos.
// En Expo Go se muestra una alerta en su lugar.
export async function scheduleLocalNotification(title: string, body: string, seconds: number = 5) {
  // En Expo Go o sin módulo se muestra una alerta en su lugar.
  if (isExpoGo || !NotificationsInstance) {
    console.log(`[ALERT] ${title}: ${body}`);
    Alert.alert(title, body);
    return;
  }

  try {
    // Programa la notificación con título, texto y sonido.
    await NotificationsInstance.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      // Se mostrará dentro de "seconds" segundos.
      trigger: { seconds },
    });
  } catch (error) {
    // Si falla, lo muestra en la consola.
    console.log('No se pudo programar notificación:', (error as Error).message);
  }
}

// Hook que configura las notificaciones al abrir la app y devuelve el token push.
export function useLocalNotifications() {
  // Estado donde se guarda el token push.
  const [pushToken, setPushToken] = useState<string | null>(null);

  // Se ejecuta una sola vez al montar el componente.
  useEffect(() => {
    // Marca para no actualizar el estado si el componente se desmonta.
    let activo = true;

    // Pide permisos, obtiene el token y lo guarda en Firebase.
    const init = async () => {
      // Configura las notificaciones y pide permiso.
      const granted = await setupLocalNotifications();
      // Sin permiso no sigue.
      if (!granted) return;

      // Obtiene el token push.
      const token = await registerForPushNotificationsAsync();
      // Si el componente sigue montado y hay token:
      if (activo && token) {
        // lo guarda en el estado
        setPushToken(token);
        // y en Firebase.
        await savePushTokenToFirebase(token);
      }
    };

    // Ejecuta la inicialización.
    init();

    // Listener: notificación recibida mientras la app está abierta
    const receivedListener = NotificationsInstance?.addNotificationReceivedListener?.(
      (notification: any) => {
        // Muestra el contenido en la consola.
        console.log('Notificación recibida:', notification);
        // Muestra el título y el texto en una alerta.
        Alert.alert(
          notification.request.content.title || 'Notificación',
          notification.request.content.body || ''
        );
      }
    );

    // Listener: usuario tocó la notificación
    const responseListener = NotificationsInstance?.addNotificationResponseReceivedListener?.(
      (response: any) => {
        // Muestra la respuesta en la consola.
        console.log('Respuesta a notificación:', response);
      }
    );

    // Al desmontar:
    return () => {
      // marca que ya no está activo,
      activo = false;
      // y quita los dos oyentes de notificaciones.
      receivedListener?.remove?.();
      responseListener?.remove?.();
    };
  }, []);

  // Devuelve el token push.
  return { pushToken };
}

// Indica si la app se está ejecutando dentro de Expo Go.
export { isExpoGo };
