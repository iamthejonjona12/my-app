import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import React, { useState, useEffect, useCallback } from 'react';
import { Button } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ref, push, onValue, off, set } from 'firebase/database';
import database from '../../firebaseConfig';

const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? '';
const GROQ_MODEL = 'openai/gpt-oss-20b';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const COOLDOWN_MS = 3000;

interface Mensaje {
  id: string;
  texto: string;
  isUser: boolean;
  timestamp?: number;
}

export default function IA() {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(false);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [lastSendTime, setLastSendTime] = useState(0);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const mensajesRef = ref(database, 'chatIA');
    onValue(mensajesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const listaMensajes: Mensaje[] = Object.keys(data).map((key) => ({
          id: key,
          texto: data[key].texto,
          isUser: data[key].isUser,
          timestamp: data[key].timestamp,
        }));
        listaMensajes.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        setMensajes(listaMensajes);
      } else {
        setMensajes([
          { id: '1', texto: "Hola, soy tu asistente de IA veterinaria. ¿En qué puedo ayudarte?", isUser: false, timestamp: Date.now() },
        ]);
      }
      setCargandoHistorial(false);
    });

    return () => {
      off(mensajesRef);
    };
  }, []);

  const guardarEnFirebase = async (mensaje: Mensaje) => {
    try {
      const mensajesRef = ref(database, 'chatIA');
      const nuevoRef = push(mensajesRef);
      await set(nuevoRef, {
        texto: mensaje.texto,
        isUser: mensaje.isUser,
        timestamp: mensaje.timestamp || Date.now(),
      });
    } catch (error) {
      console.error('Error al guardar en Firebase:', error);
    }
  };

  const llamarGroq = async (mensajeUsuario: string) => {
    try {
      const respuesta = await fetch(GROQ_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: GROQ_MODEL,
          messages: [
            {
              role: 'system',
              content: 'Eres un asistente de IA veterinaria. Responde en español con recomendaciones médicas veterinarias de forma profesional y clara.',
            },
            ...mensajes
              .filter((m) => m.isUser || m.texto)
              .slice(-10)
              .map((m) => ({
                role: m.isUser ? 'user' : 'assistant',
                content: m.texto,
              })),
            {
              role: 'user',
              content: mensajeUsuario,
            },
          ],
          max_tokens: 500,
          temperature: 0.7,
        }),
      });

      if (!respuesta.ok) {
        const errorBody = await respuesta.text();
        throw new Error(`Error de API (${respuesta.status}): ${errorBody}`);
      }

      const datos = await respuesta.json();
      return datos.choices[0]?.message?.content || 'No se pudo generar una respuesta.';
    } catch (error) {
      console.error('Error al llamar a Groq:', error);
      const mensajeError = error instanceof Error ? error.message : 'Error desconocido';
      if (mensajeError.includes('429') || mensajeError.includes('Rate limit')) {
        return '⏳ Límite de uso alcanzado. Espera unos minutos antes de enviar otro mensaje.';
      }
      return `Error al conectar con el servicio de IA: ${mensajeError}`;
    }
  };

  const enviarMensaje = useCallback(async () => {
    if (!inputText.trim() || loading) return;

    const ahora = Date.now();
    if (ahora - lastSendTime < COOLDOWN_MS) {
      Alert.alert("Espera", `Debes esperar ${Math.ceil((COOLDOWN_MS - (ahora - lastSendTime)) / 1000)}s antes de enviar otro mensaje.`);
      return;
    }

    setLoading(true);

    const nuevoMensaje: Mensaje = {
      id: Date.now().toString(),
      texto: inputText.trim(),
      isUser: true,
      timestamp: Date.now(),
    };

    setMensajes((prev) => [...prev, nuevoMensaje]);
    guardarEnFirebase(nuevoMensaje);
    setInputText("");

    try {
      const respuestaTexto = await llamarGroq(inputText.trim());

      const respuestaAI: Mensaje = {
        id: (Date.now() + 1).toString(),
        texto: respuestaTexto,
        isUser: false,
        timestamp: Date.now() + 1,
      };

      setMensajes((prev) => [...prev, respuestaAI]);
      guardarEnFirebase(respuestaAI);
      setLastSendTime(Date.now());
    } catch (error) {
      console.error('Error:', error);
    } finally {
      setLoading(false);
    }
  }, [inputText, loading, mensajes, lastSendTime]);

  if (cargandoHistorial) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#5e5d62" />
        <Text style={styles.loadingText}>Cargando historial de chat...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={[styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
      }]}>
        <Text style={styles.title}>Asistente de Inteligencia Artificial</Text>
        <Text style={styles.subtitle}>Modelo: {GROQ_MODEL}</Text>

        <View style={styles.chatContainer}>
          <FlatList
            data={mensajes}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <View style={[styles.mensaje, item.isUser ? styles.mensajeUser : styles.mensajeAI]}>
                <Text style={styles.mensajeTexto}>{item.texto}</Text>
              </View>
            )}
          />
          {loading && (
            <View style={[styles.mensaje, styles.mensajeAI]}>
              <ActivityIndicator size="small" color="#5e5d62" />
            </View>
          )}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.chatInput}
              placeholder="Pregunta sobre diagnósticos..."
              value={inputText}
              onChangeText={setInputText}
              onSubmitEditing={enviarMensaje}
              editable={!loading}
            />
            <Button mode="contained" onPress={enviarMensaje} style={styles.sendButton} disabled={!inputText.trim() || loading}>
              {loading ? '...' : 'Enviar'}
            </Button>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#5e5d62',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5e5d62',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#888',
    marginBottom: 15,
  },
  chatContainer: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
  },
  mensaje: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  mensajeUser: {
    alignSelf: 'flex-end',
    backgroundColor: '#e0e0e0',
  },
  mensajeAI: {
    alignSelf: 'flex-start',
    backgroundColor: '#d1e7bb',
  },
  mensajeTexto: {
    fontSize: 14,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
  },
  chatInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 8,
    marginRight: 10,
    backgroundColor: '#f5f5f5',
    color: '#111827',
  },
  sendButton: {
    paddingHorizontal: 15,
  },
});
