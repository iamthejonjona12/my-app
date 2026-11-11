import { View, Text, TextInput, ScrollView, StyleSheet, Alert, TouchableOpacity, ActivityIndicator } from 'react-native';
import React, {useState, useEffect} from 'react';
import { Button } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { registerForPushNotificationsAsync, sendPushNotification, scheduleLocalNotification } from '@/hooks/useNotifications';
import { auth } from '../../firebaseConfig';
import { ref, onValue } from 'firebase/database';
import database from '../../firebaseConfig';

export default function Notificaciones() {
  const insets = useSafeAreaInsets();
  const [titulo, setTitulo] = useState('Nueva consulta');
  const [cuerpo, setCuerpo] = useState('ya hiciste tu reserva');
  const [imagen, setImagen] = useState('');
  const [nombreOpcional, setNombreOpcional] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [token, setToken] = useState('');
  const [tokenFirebase, setTokenFirebase] = useState('');
  const [cargandoToken, setCargandoToken] = useState(false);

  // Leer el push token guardado en Firebase al iniciar
  useEffect(() => {
    const user = auth.currentUser;
    if (!user) return;

    setCargandoToken(true);
    const tokenRef = ref(database, `pushTokens/${user.uid}`);
    const unsub = onValue(tokenRef, (snapshot) => {
      const data = snapshot.val();
      if (data?.token) {
        setTokenFirebase(data.token);
        // Si no hay token local, usar el de Firebase
        if (!token) {
          setToken(data.token);
        }
      }
      setCargandoToken(false);
    });

    return () => unsub();
  }, [token]);

  const obtenerToken = async () => {
    try {
      const pushToken = await registerForPushNotificationsAsync();
      if (pushToken) {
        setToken(pushToken);
        Alert.alert('Token obtenido', 'Push token listo para recibir notificaciones');
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  const enviarNotificacionExpo = async () => {
    const tokenAUsar = token || tokenFirebase;
    if (!tokenAUsar) {
      Alert.alert('Error', 'No hay push token disponible. Obtén uno primero.');
      return;
    }
    if (!titulo.trim() || !cuerpo.trim()) {
      Alert.alert('Error', 'Título y cuerpo son requeridos');
      return;
    }

    setEnviando(true);
    try {
      await sendPushNotification(tokenAUsar);
      Alert.alert('�?xito', 'Notificación enviada vía Expo');
    } catch (error: any) {
      Alert.alert('Error al enviar', error.message);
    } finally {
      setEnviando(false);
    }
  };

  const enviarNotificacionFCM = async () => {
    const tokenAUsar = token || tokenFirebase;
    if (!tokenAUsar) {
      Alert.alert('Error', 'No hay push token disponible. Obtén uno primero.');
      return;
    }
    if (!titulo.trim() || !cuerpo.trim()) {
      Alert.alert('Error', 'Título y cuerpo son requeridos');
      return;
    }

    setEnviando(true);
    try {
      const message = {
        to: tokenAUsar,
        sound: 'default',
        title: titulo.trim(),
        body: cuerpo.trim(),
        image: imagen.trim() || undefined,
        data: {
          nombre: nombreOpcional.trim() || 'Notificación',
          tipo: 'push',
        },
      };

      const respuesta = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'key=AAAAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx', // Reemplaza con tu Server Key de Firebase Console
        },
        body: JSON.stringify(message),
      });

      const resultado = await respuesta.json();
      if (respuesta.ok && resultado.success === 1) {
        Alert.alert('�?xito', 'Notificación enviada vía FCM');
      } else {
        throw new Error(resultado.error || 'Error desconocido de FCM');
      }
    } catch (error: any) {
      Alert.alert('Error FCM', error.message);
    } finally {
      setEnviando(false);
    }
  };

  const programarLocal = async () => {
    try {
      await scheduleLocalNotification(titulo.trim() || 'Recordatorio', cuerpo.trim() || 'Notificación local', 5);
      Alert.alert('Programada', 'Notificación local programada en 5 segundos');
    } catch (error: any) {
      Alert.alert('Error', error.message);
    }
  };

  return (
    <ScrollView
      style={[styles.container, {paddingTop: insets.top + 20}]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Notificaciones Push</Text>
      <Text style={styles.subtitle}>Envía notificaciones a este dispositivo</Text>

      <View style={styles.card}>
        <Text style={styles.label}>Título de la notificación</Text>
        <TextInput
          style={styles.input}
          placeholder="Ej: Nueva consulta"
          value={titulo}
          onChangeText={setTitulo}
        />

        <Text style={styles.label}>Texto de la notificación</Text>
        <TextInput
          style={[styles.input, {height: 100, textAlignVertical: 'top'}]}
          placeholder="Ej: ya hiciste tu reserva"
          value={cuerpo}
          onChangeText={setCuerpo}
          multiline
        />

        <Text style={styles.label}>Imagen de notificación (opcional)</Text>
        <TextInput
          style={styles.input}
          placeholder="https://tuapp.com/imagen.png"
          value={imagen}
          onChangeText={setImagen}
        />

        <Text style={styles.label}>Nombre de la notificación (opcional)</Text>
        <TextInput
          style={styles.input}
          placeholder="Ingresar nombre opcional"
          value={nombreOpcional}
          onChangeText={setNombreOpcional}
        />

        <View style={styles.botonRow}>
          <Button
            mode="contained"
            icon="refresh"
            onPress={obtenerToken}
            style={styles.botonToken}
          >
            Obtener Push Token
          </Button>
          <Button
            mode="contained"
            icon="send"
            onPress={enviarNotificacionExpo}
            style={styles.botonEnviar}
            loading={enviando}
          >
            Enviar (Expo)
          </Button>
          <Button
            mode="contained"
            icon="send"
            onPress={enviarNotificacionFCM}
            style={styles.botonFcm}
            loading={enviando}
          >
            Enviar (FCM)
          </Button>
        </View>

        <Button
          mode="outlined"
          icon="schedule"
          onPress={programarLocal}
          style={styles.botonLocal}
        >
          Programar Notificación Local (5s)
        </Button>

        {cargandoToken && (
          <View style={styles.cargandoBox}>
            <ActivityIndicator size="small" color="#5e5d62" />
            <Text style={styles.cargandoTexto}>Leyendo token de Firebase...</Text>
          </View>
        )}

        {tokenFirebase && (
          <View style={styles.tokenBox}>
            <Text style={styles.tokenLabel}>Token en Firebase:</Text>
            <Text style={styles.tokenValue}>{tokenFirebase}</Text>
            <TouchableOpacity style={styles.copyToken} onPress={() => {
              Alert.alert('Token', 'Copia este token para usarlo desde tu servidor backend');
            }}>
              <Text style={styles.copyText}>Copiar</Text>
            </TouchableOpacity>
          </View>
        )}

        {token && !tokenFirebase && (
          <View style={styles.tokenBox}>
            <Text style={styles.tokenLabel}>Push Token (local):</Text>
            <Text style={styles.tokenValue}>{token}</Text>
            <TouchableOpacity style={styles.copyToken} onPress={() => {
              Alert.alert('Token', 'Guarda este token para enviar notificaciones desde tu servidor');
            }}>
              <Text style={styles.copyText}>Copiar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Notificaciones nativas con Expo Notifications + FCM</Text>
        <Text style={styles.footerText2}>
          �s�️ Para FCM real, reemplaza la 'Authorization: key=' con tu Server Key de Firebase Console
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 80 + 20,
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#570707',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    color: '#666',
    marginBottom: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    elevation: 3,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#5e5d62',
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#f7f7f7',
    fontSize: 15,
    color: '#333',
  },
  botonRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
    marginTop: 10,
  },
  botonToken: {
    flex: 1,
    minWidth: 120,
    backgroundColor: '#570707',
  },
  botonEnviar: {
    flex: 1,
    minWidth: 120,
    backgroundColor: '#bd1849',
  },
  botonFcm: {
    flex: 1,
    minWidth: 120,
    backgroundColor: '#1a73e8',
  },
  botonLocal: {
    marginTop: 15,
    backgroundColor: '#0dd9ef',
    width: '100%',
  },
  cargandoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    padding: 10,
    backgroundColor: '#fff3cd',
    borderRadius: 8,
  },
  cargandoTexto: {
    fontSize: 13,
    color: '#856404',
  },
  tokenBox: {
    marginTop: 20,
    backgroundColor: '#eef4ff',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tokenLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#3b82f6',
    marginRight: 8,
  },
  tokenValue: {
    fontSize: 11,
    color: '#333',
    flex: 1,
  },
  copyToken: {
    marginLeft: 8,
  },
  copyText: {
    fontSize: 12,
    color: '#3b82f6',
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    fontSize: 12,
    color: '#999',
  },
  footerText2: {
    fontSize: 10,
    color: '#ff6b6b',
    marginTop: 4,
    textAlign: 'center',
  },
});
