// Pantalla para recuperar la cuenta con el número de teléfono en 3 pasos:
// 1) escribir el número, 2) escribir el código del SMS, 3) elegir una contraseña nueva.

// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
// Importa React y el hook de estado.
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
// Hook para navegar entre pantallas.
import { useRouter } from "expo-router";
// Iconos de Ionicons.
import { Ionicons } from "@expo/vector-icons";
// Funciones de la capa de recuperación por teléfono (sin servicio conectado todavía).
import {
  enviarCodigoRecuperacion,
  verificarCodigoRecuperacion,
  restablecerContrasenaConTelefono,
  recuperacionTelefonoDisponible,
  telefonoValido,
} from "../lib/phone-recovery";

// Los 3 pasos posibles de la pantalla.
type Paso = "telefono" | "codigo" | "contrasena";

// Componente de la pantalla de recuperación por teléfono.
export default function PhoneRecovery() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Paso en el que está el usuario (empieza pidiendo el teléfono).
  const [paso, setPaso] = useState<Paso>("telefono");
  // Número de teléfono escrito.
  const [telefono, setTelefono] = useState("");
  // Código recibido por SMS.
  const [codigo, setCodigo] = useState("");
  // Token que devuelve el servicio al verificar el código.
  const [token, setToken] = useState("");
  // Contraseña nueva y su confirmación.
  const [contrasena, setContrasena] = useState("");
  const [confirmacion, setConfirmacion] = useState("");
  // true mientras se espera la respuesta del servicio.
  const [loading, setLoading] = useState(false);
  // Si hay un servicio de SMS conectado (por ahora siempre false).
  const disponible = recuperacionTelefonoDisponible();

  // Ejecuta una acción mostrando el indicador de carga y un mensaje si falla.
  const ejecutar = async (accion: () => Promise<void>) => {
    // Activa el indicador de carga.
    setLoading(true);
    try {
      // Hace la acción del paso actual.
      await accion();
    } catch (error: any) {
      // Muestra el error en la consola.
      console.error("Error en recuperación por teléfono:", error);
      // Muestra el mensaje del error al usuario.
      Alert.alert("Error", error?.message ?? "Ocurrió un error inesperado");
    } finally {
      // Al terminar, quita el indicador de carga.
      setLoading(false);
    }
  };

  // Paso 1: valida el número y pide el código.
  const enviarCodigo = () => {
    // Si el número no tiene formato internacional, avisa y no sigue.
    if (!telefonoValido(telefono)) {
      Alert.alert("Error", "Escribe tu número con código de país, por ejemplo +5491122334455");
      return;
    }
    ejecutar(async () => {
      // Pide al servicio que envíe el SMS.
      await enviarCodigoRecuperacion(telefono);
      // Pasa al paso del código.
      setPaso("codigo");
    });
  };

  // Paso 2: verifica el código recibido.
  const verificarCodigo = () => {
    // El código debe tener al menos 4 caracteres.
    if (codigo.trim().length < 4) {
      Alert.alert("Error", "Escribe el código que recibiste por SMS");
      return;
    }
    ejecutar(async () => {
      // Guarda el token que devuelve el servicio.
      setToken(await verificarCodigoRecuperacion(telefono, codigo));
      // Pasa al paso de la contraseña nueva.
      setPaso("contrasena");
    });
  };

  // Paso 3: cambia la contraseña.
  const cambiarContrasena = () => {
    // Firebase exige al menos 6 caracteres.
    if (contrasena.length < 6) {
      Alert.alert("Error", "La contraseña debe tener al menos 6 caracteres");
      return;
    }
    // Las dos contraseñas deben coincidir.
    if (contrasena !== confirmacion) {
      Alert.alert("Error", "Las contraseñas no coinciden");
      return;
    }
    ejecutar(async () => {
      // Pide al servicio que cambie la contraseña.
      await restablecerContrasenaConTelefono(token, contrasena);
      // Avisa que todo salió bien.
      Alert.alert("Éxito", "Tu contraseña fue cambiada. Ya puedes iniciar sesión.");
      // Vuelve al login.
      router.replace("/login");
    });
  };

  // Texto de ayuda que cambia según el paso.
  const subtitulo =
    paso === "telefono"
      ? "Ingresa el número de teléfono vinculado a tu cuenta"
      : paso === "codigo"
        ? `Ingresa el código que enviamos a ${telefono}`
        : "Elige tu nueva contraseña";

  // Interfaz de la pantalla.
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
            {/* Flecha para volver a la pantalla anterior. */}
            <TouchableOpacity onPress={() => router.back()}>
              <Ionicons name="arrow-back-outline" size={24} color="#570707" />
            </TouchableOpacity>
            {/* Título de la pantalla. */}
            <Text style={styles.title}>Recuperar por teléfono</Text>
          </View>

          {/* Texto de ayuda del paso actual. */}
          <Text style={styles.subtitle}>{subtitulo}</Text>

          {/* Aviso mientras no haya un servicio de SMS conectado. */}
          {!disponible && (
            <View style={styles.aviso}>
              <Ionicons name="information-circle-outline" size={18} color="#92400e" />
              <Text style={styles.avisoTexto}>
                Esta opción estará disponible próximamente. Por ahora usa la recuperación por correo.
              </Text>
            </View>
          )}

          {/* Paso 1: número de teléfono. */}
          {paso === "telefono" && (
            <>
              <Text style={styles.label}>Número de teléfono</Text>
              <TextInput
                style={styles.input}
                placeholder="+5491122334455"
                placeholderTextColor="#9aa0a6"
                value={telefono}
                onChangeText={setTelefono}
                keyboardType="phone-pad"
                autoComplete="tel"
              />
            </>
          )}

          {/* Paso 2: código del SMS. */}
          {paso === "codigo" && (
            <>
              <Text style={styles.label}>Código de verificación</Text>
              <TextInput
                style={styles.input}
                placeholder="123456"
                placeholderTextColor="#9aa0a6"
                value={codigo}
                onChangeText={setCodigo}
                keyboardType="number-pad"
                autoComplete="sms-otp"
                maxLength={8}
              />
              {/* Permite volver a escribir otro número. */}
              <TouchableOpacity onPress={() => setPaso("telefono")} disabled={loading}>
                <Text style={styles.link}>Cambiar número o reenviar código</Text>
              </TouchableOpacity>
            </>
          )}

          {/* Paso 3: contraseña nueva. */}
          {paso === "contrasena" && (
            <>
              <Text style={styles.label}>Nueva contraseña</Text>
              <TextInput
                style={styles.input}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor="#9aa0a6"
                value={contrasena}
                onChangeText={setContrasena}
                secureTextEntry
              />
              <Text style={styles.label}>Confirmar contraseña</Text>
              <TextInput
                style={styles.input}
                placeholder="Repite la contraseña"
                placeholderTextColor="#9aa0a6"
                value={confirmacion}
                onChangeText={setConfirmacion}
                secureTextEntry
              />
            </>
          )}

          {/* Botón principal: su acción y texto dependen del paso. Se desactiva sin servicio o mientras carga. */}
          <TouchableOpacity
            style={[styles.button, (!disponible || loading) && styles.buttonDisabled]}
            onPress={paso === "telefono" ? enviarCodigo : paso === "codigo" ? verificarCodigo : cambiarContrasena}
            activeOpacity={0.9}
            disabled={!disponible || loading}
          >
            {loading ? (
              // Círculo de carga.
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              // Texto del botón según el paso.
              <Text style={styles.buttonText}>
                {paso === "telefono" ? "Enviar código" : paso === "codigo" ? "Verificar código" : "Cambiar contraseña"}
              </Text>
            )}
          </TouchableOpacity>

          {/* Enlace para usar la recuperación por correo. */}
          <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/reset-password")}>
            <Text style={styles.footer}>Recuperar con mi correo electrónico</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Estilos de la pantalla (los mismos de "Restablecer contraseña" más el aviso y el enlace).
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
    fontSize: fs(26),
    fontWeight: "800",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: fs(15),
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 22,
  },
  aviso: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#fef3c7",
    borderRadius: 12,
    padding: 12,
    marginBottom: 18,
  },
  avisoTexto: {
    flex: 1,
    color: "#92400e",
    fontSize: fs(13),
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
  link: {
    color: "#4f46e5",
    fontSize: fs(13),
    fontWeight: "600",
    marginTop: -8,
    marginBottom: 12,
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
  buttonDisabled: {
    opacity: 0.5,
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
