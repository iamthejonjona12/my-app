import { useEffect, useState } from 'react';
import { Platform, Alert } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { auth } from '../firebaseConfig';
import { ref, set } from 'firebase/database';
import database from '../firebaseConfig';

let NotificationsInstance: any = null;
const isExpoGo = Constants.appOwnership === 'expo';

if (!isExpoGo) {
  try {
    NotificationsInstance = require('expo-notifications');
  } catch (e) {
    console.log('expo-notifications no disponible');
  }
}

// Handler de notificaciones entrantes
NotificationsInstance?.setNotificationHandler?.({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/**
 * Registra el dispositivo para recibir notificaciones push.
 * Retorna el Expo Push Token o null si no se pudo obtener.
 */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  if (!NotificationsInstance) {
    console.log('expo-notifications no disponible');
    return null;
  }

  // Solo en dispositivos físicos (no emuladores)
  if (!Device.isDevice) {
    alert('Debes usar un dispositivo físico para obtener el token push');
    return null;
  }

  // 1. Verificar el estatus actual de los permisos
  const { status: existingStatus } = await NotificationsInstance.getPermissionsAsync();
  let finalStatus = existingStatus;

  // 2. Si no hay permisos concedidos, solicitarlos
  if (existingStatus !== 'granted') {
    const { status } = await NotificationsInstance.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    alert('¡Se necesitan permisos para las notificaciones push!');
    return null;
  }

  // 3. Obtener el token de Expo
  const tokenData = await NotificationsInstance.getExpoPushTokenAsync({
    // projectId: 'tu-project-id-aqui' // Descomenta si usas EAS Build
  });

  const token = tokenData.data;
  console.log("MI EXPO PUSH TOKEN:", token);
  return token;
}

/**
 * Guarda el push token en Firebase Realtime Database
 */
export async function savePushTokenToFirebase(token: string) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    await set(ref(database, `pushTokens/${user.uid}`), {
      token,
      platform: Platform.OS,
      updatedAt: Date.now(),
    });
  } catch (error) {
    console.log('Error guardando push token:', error);
  }
}

export async function sendPushNotification(expoPushToken: string) {
  const message = {
    to: expoPushToken,
    sound: 'default',
    title: 'Original Title',
    body: 'And here is the body!',
    data: { someData: 'goes here' },
  };

  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Accept-encoding': 'gzip, deflate',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(message),
  });
}

/**
 * Configura notificaciones locales y registra push token automáticamente
 */
export async function setupLocalNotifications() {
  if (isExpoGo || !NotificationsInstance) return false;

  try {
    NotificationsInstance.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    if (Platform.OS === 'android') {
      await NotificationsInstance.setNotificationChannelAsync('default', {
        name: 'default',
        importance: NotificationsInstance.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#570707',
      });
    }
    const { status } = await NotificationsInstance.requestPermissionsAsync();
    return status === 'granted';
  } catch (error) {
    console.log('Notificaciones no disponibles:', (error as Error).message);
    return false;
  }
}

export async function scheduleLocalNotification(title: string, body: string, seconds: number = 5) {
  if (isExpoGo || !NotificationsInstance) {
    console.log(`[ALERT] ${title}: ${body}`);
    Alert.alert(title, body);
    return;
  }

  try {
    await NotificationsInstance.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: { seconds },
    });
  } catch (error) {
    console.log('No se pudo programar notificación:', (error as Error).message);
  }
}

export function useLocalNotifications() {
  const [pushToken, setPushToken] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    const init = async () => {
      const granted = await setupLocalNotifications();
      if (!granted) return;

      const token = await registerForPushNotificationsAsync();
      if (activo && token) {
        setPushToken(token);
        await savePushTokenToFirebase(token);
      }
    };

    init();

    // Listener: notificación recibida mientras la app está abierta
    const receivedListener = NotificationsInstance?.addNotificationReceivedListener?.(
      (notification: any) => {
        console.log('Notificación recibida:', notification);
        Alert.alert(
          notification.request.content.title || 'Notificación',
          notification.request.content.body || ''
        );
      }
    );

    // Listener: usuario tocó la notificación
    const responseListener = NotificationsInstance?.addNotificationResponseReceivedListener?.(
      (response: any) => {
        console.log('Respuesta a notificación:', response);
      }
    );

    return () => {
      activo = false;
      receivedListener?.remove?.();
      responseListener?.remove?.();
    };
  }, []);

  return { pushToken };
}

export { isExpoGo };
