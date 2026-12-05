// Pantalla del asistente de IA veterinaria: chat con el modelo de Groq.
// Los mensajes se guardan en Firebase para conservar el historial de cada cuenta.

// Componentes de React Native que usa la pantalla.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import { View, Text, TextInput, FlatList, StyleSheet, ActivityIndicator, Alert, KeyboardAvoidingView, Platform } from 'react-native';
// Importa React y los hooks de estado, efecto y memorizar funciones.
import React, { useState, useEffect, useCallback } from 'react';
// Botón de react-native-paper.
import { Button } from 'react-native-paper';
// Hook que da los márgenes seguros de la pantalla.
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Funciones de Firebase para leer y escribir en tiempo real.
import { ref, push, onValue, off, set } from 'firebase/database';
// Instancia de la base de datos.
import database from '../../firebaseConfig';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';

// Configuración de la API de Groq y tiempo mínimo entre mensajes (3 segundos).
// Clave de la API de Groq: se lee del archivo .env.local (no se sube a GitHub).
const GROQ_API_KEY = process.env.EXPO_PUBLIC_GROQ_API_KEY ?? '';
// Modelo de IA que se usa.
const GROQ_MODEL = 'openai/gpt-oss-20b';
// Dirección de la API de Groq.
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
// Tiempo mínimo entre mensajes, en milisegundos.
const COOLDOWN_MS = 3000;

// Instrucciones que recibe la IA: solo responder temas veterinarios y en español.
const SYSTEM_PROMPT = `Eres un asistente de inteligencia artificial exclusivo para medicina y cuidado veterinario.

Reglas obligatorias:
- Solo responde preguntas relacionadas con animales: salud, enfermedades, síntomas, tratamientos, alimentación, comportamiento, reproducción, vacunas, cuidado y bienestar animal.
- Si la pregunta no es sobre veterinaria o animales, recházala amablemente respondiendo únicamente: "Solo puedo ayudarte con temas veterinarios y de salud animal." No respondas el tema no veterinario ni des información general.
- No des diagnósticos definitivos ni recetas médicas; recomienda siempre consultar a un médico veterinario.
- En casos de emergencia, indica acudir de inmediato a un veterinario.
- Responde en español, de forma clara, breve y profesional.`;


// Estructura de un mensaje del chat.
interface Mensaje {
  // Identificador del mensaje.
  id: string;
  // Texto del mensaje.
  texto: string;
  // true si lo escribió el usuario, false si es de la IA.
  isUser: boolean;
  // Fecha en milisegundos (para ordenar).
  timestamp?: number;
}

// Componente de la pantalla de IA.
export default function IA() {
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;
  // Estado del chat: mensajes, texto escrito, cargas y hora del último envío.
  // Lista de mensajes del chat.
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  // Texto que el usuario está escribiendo.
  const [inputText, setInputText] = useState("");
  // true mientras la IA responde.
  const [loading, setLoading] = useState(false);
  // true mientras se carga el historial.
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  // Momento del último envío.
  const [lastSendTime, setLastSendTime] = useState(0);
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();

  // Carga el historial de chat desde Firebase y lo mantiene actualizado.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/chatIA".
    const mensajesRef = ref(database, rutaCuenta(cuenta, 'chatIA'));
    // Se ejecuta cada vez que cambian los mensajes guardados.
    onValue(mensajesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay mensajes guardados:
      if (data) {
        // los convierte en lista,
        const listaMensajes: Mensaje[] = Object.keys(data).map((key) => ({
          id: key,
          texto: data[key].texto,
          isUser: data[key].isUser,
          timestamp: data[key].timestamp,
        }));
        // los ordena del más viejo al más nuevo
        listaMensajes.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
        // y los guarda en el estado.
        setMensajes(listaMensajes);
      } else {
        // Si no hay historial, muestra un mensaje de bienvenida.
        setMensajes([
          { id: '1', texto: "Hola, soy tu asistente de IA veterinaria. ¿En qué puedo ayudarte?", isUser: false, timestamp: Date.now() },
        ]);
      }
      // Termina la carga del historial.
      setCargandoHistorial(false);
    });

    // Al salir de la pantalla se deja de escuchar Firebase.
    return () => {
      // Deja de escuchar los cambios.
      off(mensajesRef);
    };
  }, [cuenta]);

  // Guarda un mensaje en Firebase.
  const guardarEnFirebase = async (mensaje: Mensaje) => {
    try {
      // Referencia al chat de la cuenta.
      const mensajesRef = ref(database, rutaCuenta(cuenta, 'chatIA'));
      // Crea un nuevo espacio con id automático.
      const nuevoRef = push(mensajesRef);
      // Guarda el texto, quién lo escribió y la fecha.
      await set(nuevoRef, {
        texto: mensaje.texto,
        isUser: mensaje.isUser,
        timestamp: mensaje.timestamp || Date.now(),
      });
    } catch (error) {
      // Si falla, lo muestra en la consola.
      console.error('Error al guardar en Firebase:', error);
    }
  };

  // Envía la pregunta a Groq junto con los últimos 10 mensajes como contexto.
  const llamarGroq = async (mensajeUsuario: string) => {
    try {
      // Hace la petición a la API de Groq.
      const respuesta = await fetch(GROQ_API_URL, {
        // Método POST para enviar datos.
        method: 'POST',
        // Cabeceras: tipo JSON y la clave de acceso.
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
        },
        // Cuerpo de la petición en formato JSON.
        body: JSON.stringify({
          // Modelo a usar.
          model: GROQ_MODEL,
          // Lista de mensajes que recibe la IA:
          messages: [
            // primero las instrucciones del sistema,
            {
              role: 'system',
              content: SYSTEM_PROMPT,
            },
            // luego los últimos 10 mensajes del chat (usuario = "user", IA = "assistant"),
            ...mensajes
              .filter((m) => m.isUser || m.texto)
              .slice(-10)
              .map((m) => ({
                role: m.isUser ? 'user' : 'assistant',
                content: m.texto,
              })),
            // y al final la pregunta nueva del usuario.
            {
              role: 'user',
              content: mensajeUsuario,
            },
          ],
          // Largo máximo de la respuesta.
          max_tokens: 500,
          // Creatividad de la respuesta (0 = exacta, 1 = creativa).
          temperature: 0.7,
        }),
      });

      // Si la API responde con error se lanza una excepción con el detalle.
      if (!respuesta.ok) {
        // Lee el texto del error.
        const errorBody = await respuesta.text();
        // Lanza el error con el código y el detalle.
        throw new Error(`Error de API (${respuesta.status}): ${errorBody}`);
      }

      // Convierte la respuesta a objeto.
      const datos = await respuesta.json();
      // Devuelve el texto de la IA (o un mensaje si vino vacío).
      return datos.choices[0]?.message?.content || 'No se pudo generar una respuesta.';
    } catch (error) {
      // Muestra el error en la consola.
      console.error('Error al llamar a Groq:', error);
      // Obtiene el texto del error.
      const mensajeError = error instanceof Error ? error.message : 'Error desconocido';
      // Si es por límite de uso (error 429), devuelve un aviso especial.
      if (mensajeError.includes('429') || mensajeError.includes('Rate limit')) {
        return '⏳ Límite de uso alcanzado. Espera unos minutos antes de enviar otro mensaje.';
      }
      // Para otros errores devuelve un mensaje con el detalle.
      return `Error al conectar con el servicio de IA: ${mensajeError}`;
    }
  };

  // Envía el mensaje del usuario, pide la respuesta a la IA y guarda ambos.
  const enviarMensaje = useCallback(async () => {
    // Si el texto está vacío o ya se está enviando, no hace nada.
    if (!inputText.trim() || loading) return;

    // Evita enviar mensajes demasiado seguidos.
    // Momento actual.
    const ahora = Date.now();
    // Si no pasaron 3 segundos desde el último envío, avisa y no envía.
    if (ahora - lastSendTime < COOLDOWN_MS) {
      Alert.alert("Espera", `Debes esperar ${Math.ceil((COOLDOWN_MS - (ahora - lastSendTime)) / 1000)}s antes de enviar otro mensaje.`);
      return;
    }

    // Activa el indicador de carga.
    setLoading(true);

    // Mensaje del usuario que se agrega al chat.
    const nuevoMensaje: Mensaje = {
      // Id basado en la fecha actual.
      id: Date.now().toString(),
      // Texto sin espacios sobrantes.
      texto: inputText.trim(),
      // Es del usuario.
      isUser: true,
      // Fecha actual.
      timestamp: Date.now(),
    };

    // Agrega el mensaje a la lista en pantalla.
    setMensajes((prev) => [...prev, nuevoMensaje]);
    // Lo guarda en Firebase.
    guardarEnFirebase(nuevoMensaje);
    // Limpia el campo de texto.
    setInputText("");

    // Respuesta de la IA que se agrega al chat.
    try {
      // Pide la respuesta a la IA.
      const respuestaTexto = await llamarGroq(inputText.trim());

      // Mensaje con la respuesta de la IA.
      const respuestaAI: Mensaje = {
        id: (Date.now() + 1).toString(),
        texto: respuestaTexto,
        isUser: false,
        timestamp: Date.now() + 1,
      };

      // Agrega la respuesta a la lista en pantalla.
      setMensajes((prev) => [...prev, respuestaAI]);
      // La guarda en Firebase.
      guardarEnFirebase(respuestaAI);
      // Guarda el momento del envío.
      setLastSendTime(Date.now());
    } catch (error) {
      // Si falla, lo muestra en la consola.
      console.error('Error:', error);
    } finally {
      // Al terminar, quita el indicador de carga.
      setLoading(false);
    }
  // La función se recrea cuando cambian estos valores.
  }, [inputText, loading, mensajes, lastSendTime]);

  // Pantalla de carga mientras se obtiene el historial.
  if (cargandoHistorial) {
    return (
      // Contenedor centrado.
      <View style={[styles.container, styles.centered]}>
        {/* Círculo de carga. */}
        <ActivityIndicator size="large" color="#5e5d62" />
        {/* Texto de carga. */}
        <Text style={styles.loadingText}>Cargando historial de chat...</Text>
      </View>
    );
  }

  // Interfaz del chat.
  return (
    // Evita que el teclado tape el campo de texto.
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Contenedor con márgenes según la pantalla. */}
      <View style={[styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
      }]}>
        {/* Título. */}
        <Text style={styles.title}>Asistente de Inteligencia Artificial</Text>
        {/* Subtítulo con el modelo usado. */}
        <Text style={styles.subtitle}>Solo temas veterinarios · Modelo: {GROQ_MODEL}</Text>

        {/* Lista de mensajes (los del usuario y los de la IA tienen estilos distintos) */}
        {/* Caja del chat. */}
        <View style={styles.chatContainer}>
          {/* Lista de mensajes. */}
          <FlatList
            // Datos de la lista.
            data={mensajes}
            // Clave única de cada mensaje.
            keyExtractor={(item) => item.id}
            // Permite tocar botones con el teclado abierto.
            keyboardShouldPersistTaps="handled"
            // Cómo se dibuja cada mensaje.
            renderItem={({ item }) => (
              // Burbuja con estilo distinto para usuario o IA.
              <View style={[styles.mensaje, item.isUser ? styles.mensajeUser : styles.mensajeAI]}>
                {/* Texto del mensaje. */}
                <Text style={styles.mensajeTexto}>{item.texto}</Text>
              </View>
            )}
          />
          {/* Indicador mientras la IA responde */}
          {/* Solo se muestra mientras loading es true. */}
          {loading && (
            // Burbuja de la IA.
            <View style={[styles.mensaje, styles.mensajeAI]}>
              {/* Círculo de carga pequeño. */}
              <ActivityIndicator size="small" color="#5e5d62" />
            </View>
          )}
          {/* Campo de texto y botón para enviar */}
          {/* Fila con el campo y el botón. */}
          <View style={styles.inputRow}>
            {/* Campo donde se escribe la pregunta. */}
            <TextInput
              // Estilo del campo.
              style={styles.chatInput}
              // Texto de ejemplo.
              placeholder="Pregunta sobre salud animal..."
              // Valor actual.
              value={inputText}
              // Actualiza el texto al escribir.
              onChangeText={setInputText}
              // Al presionar "enviar" en el teclado, envía el mensaje.
              onSubmitEditing={enviarMensaje}
              // No se puede escribir mientras la IA responde.
              editable={!loading}
              // Muestra el botón "enviar" en el teclado.
              returnKeyType="send"
            />
            {/* Botón Enviar; se desactiva si no hay texto o está cargando. */}
            <Button mode="contained" onPress={enviarMensaje} style={styles.sendButton} disabled={!inputText.trim() || loading}>
              {/* Muestra "..." mientras carga, si no "Enviar". */}
              {loading ? '...' : 'Enviar'}
            </Button>
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

// Estilos de la pantalla.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Transparente: el color de fondo lo pone el layout (botón de paleta).
    backgroundColor: 'transparent',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: fs(14),
    color: '#5e5d62',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  title: {
    fontSize: fs(24),
    fontWeight: 'bold',
    color: '#5e5d62',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fs(12),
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
    fontSize: fs(14),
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
