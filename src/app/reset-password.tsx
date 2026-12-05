// Pantalla para recuperar la contraseña: envía un correo de restablecimiento con Firebase.

// Importa React y el hook de estado.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React, { useState } from "react";
// Componentes de React Native que usa la pantalla.
import {
  View,
  TextInput,
  StyleSheet,
  Text,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
} from "react-native";
// Función de Firebase que envía el correo para cambiar la contraseña.
import { sendPasswordResetEmail } from "firebase/auth";
// Instancia de autenticación de Firebase.
import { auth } from "../firebaseConfig";
// Hook para navegar entre pantallas.
import { useRouter } from "expo-router";
// Iconos de Ionicons.
import { Ionicons } from "@expo/vector-icons";

// Componente de la pantalla de restablecer contraseña.
export default function ResetPassword() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Correo escrito por el usuario e indicador de carga.
  // Correo escrito por el usuario.
  const [email, setEmail] = useState("");
  // true mientras se envía el correo.
  const [loading, setLoading] = useState(false);

  // Valida el correo y pide a Firebase que envíe el enlace de restablecimiento.
  const restablecerContraseña = async () => {
    // Si el correo está vacío, muestra un error y no sigue.
    if (!email.trim()) {
      Alert.alert("Error", "Ingresa tu correo electrónico");
      return;
    }

    // Activa el indicador de carga.
    setLoading(true);
    try {
      // Pide a Firebase que envíe el correo de restablecimiento.
      await sendPasswordResetEmail(auth, email.trim());
      // Avisa que el correo fue enviado.
      Alert.alert(
        "Éxito",
        "Se envió un enlace de restablecimiento a tu correo electrónico."
      );
      // Vuelve a la pantalla de login.
      router.replace("/login");
    } catch (error: any) {
      // Muestra el error en la consola.
      console.error("Error restableciendo:", error);
      // Mensaje de error por defecto.
      let mensaje = "No se pudo restablecer la contraseña";
      // Si el correo no está registrado, cambia el mensaje.
      if (error.code === "auth/user-not-found") mensaje = "No existe una cuenta con este correo";
      // Muestra el mensaje de error.
      Alert.alert("Error", mensaje);
    } finally {
      // Al terminar, quita el indicador de carga.
      setLoading(false);
    }
  };

  // Interfaz: formulario con el correo y botón para enviar el enlace.
  return (
    // Evita que el teclado tape los campos.
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Círculos decorativos de fondo */}
      <View style={styles.bgGlowOne} />
      <View style={styles.bgGlowTwo} />

      {/* Contenido desplazable. */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Tarjeta blanca con el formulario. */}
        <View style={styles.card}>
          {/* Encabezado con botón para volver */}
          <View style={styles.headerRow}>
            {/* Botón con flecha para volver a la pantalla anterior. */}
            <TouchableOpacity onPress={() => router.back()}>
              {/* Icono de flecha hacia atrás. */}
              <Ionicons name="arrow-back-outline" size={24} color="#570707" />
            </TouchableOpacity>
            {/* Título de la pantalla. */}
            <Text style={styles.title}>Restablecer contraseña</Text>
          </View>

          {/* Texto de explicación. */}
          <Text style={styles.subtitle}>
            Ingresa tu correo electrónico para recibir el enlace de restablecimiento
          </Text>

          {/* Campo del correo electrónico */}
          {/* Etiqueta del campo. */}
          <Text style={styles.label}>Correo electrónico</Text>
          {/* Campo del correo (teclado de correo, sin mayúsculas ni autocorrección). */}
          <TextInput
            style={[styles.input]}
            placeholder="tucorreo@ejemplo.com"
            placeholderTextColor="#9aa0a6"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Botón que envía el enlace (muestra un indicador mientras carga) */}
          {/* Botón que llama a restablecerContraseña; se desactiva mientras carga. */}
          <TouchableOpacity style={styles.button} onPress={restablecerContraseña} activeOpacity={0.9} disabled={loading}>
            {loading ? (
              // Círculo de carga.
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              // Texto del botón.
              <Text style={styles.buttonText}>Enviar enlace</Text>
            )}
          </TouchableOpacity>

          {/* Enlace para recuperar la cuenta con el número de teléfono. */}
          <TouchableOpacity activeOpacity={0.8} onPress={() => router.push("/phone-recovery")}>
            <Text style={styles.footer}>Recuperar con mi número de teléfono</Text>
          </TouchableOpacity>

          {/* Enlace para volver al inicio de sesión */}
          {/* Botón de texto para volver al login. */}
          <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/login")}>
            <Text style={styles.footer}>¿Ya tienes cuenta? Inicia sesión</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Estilos de la pantalla.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#eef2ff",
    position: "relative",
  },
  bgGlowOne: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: "rgba(99, 102, 241, 0.18)",
    top: -60,
    right: -40,
  },
  bgGlowTwo: {
    position: "absolute",
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: "rgba(168, 85, 247, 0.12)",
    bottom: -40,
    left: -50,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  card: {
    backgroundColor: "rgba(255, 255, 255, 0.88)",
    borderRadius: 28,
    padding: 28,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.8)",
    shadowColor: "#312e81",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  title: {
    flex: 1,
    fontSize: fs(28),
    fontWeight: "800",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: fs(15),
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 28,
  },
  label: {
    marginBottom: 8,
    fontSize: fs(13),
    color: "#4b5563",
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
    backgroundColor: '#fff',
    color: '#111827',
    fontSize: fs(16),
  },
  button: {
    backgroundColor: "#4f46e5",
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
    shadowColor: "#4f46e5",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.26,
    shadowRadius: 16,
    elevation: 6,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: fs(17),
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  footer: {
    marginTop: 22,
    textAlign: "center",
    color: "#4f46e5",
    fontWeight: "700",
    fontSize: fs(14),
  },
});
