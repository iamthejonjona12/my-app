// Pantalla de inicio de sesión: correo y contraseña, Google y Apple (solo iOS).

// Importa React y los hooks de efecto y estado.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React, { useEffect, useState } from "react";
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
  Pressable,
  type ViewStyle,
} from "react-native";
// Animaciones: entradas escalonadas tipo diapositiva y burbujas en movimiento.
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  FadeInUp,
  ZoomIn,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
// Colores de la marca.
import { MARCA } from "../constants/brand";
// Función de Firebase para iniciar sesión con correo y contraseña.
import { signInWithEmailAndPassword } from "firebase/auth";
// Instancia de autenticación de Firebase.
import { auth } from "../firebaseConfig";
// Hook para navegar entre pantallas.
import { useRouter } from "expo-router";
// Hook de la sesión.
import { useAuth } from "../context/auth-context";
// Iconos de AntDesign e Ionicons.
import { AntDesign, Ionicons } from "@expo/vector-icons";
// Componentes de Expo para el botón de Apple.
import * as AppleAuthentication from "expo-apple-authentication";
// Funciones para iniciar sesión con Apple.
import {
  esAppleDisponible,
  esCancelacionApple,
  iniciarSesionConApple,
  mensajeErrorApple,
} from "../lib/apple-auth";
// Funciones para iniciar sesión con Google.
import {
  esCancelacionGoogle,
  iniciarSesionConGoogle,
  mensajeErrorGoogle,
} from "../lib/google-auth";

// Componente de la pantalla de login.
export default function Login() {
  // Estado del formulario y de los indicadores de carga.
  // Correo escrito por el usuario.
  const [email, setEmail] = useState("");
  // Contraseña escrita por el usuario.
  const [password, setPassword] = useState("");
  // Qué campo tiene el foco (para resaltarlo).
  const [focusedInput, setFocusedInput] = useState<"email" | "password" | null>(null);
  // Si la contraseña se ve o está oculta.
  const [passwordVisible, setPasswordVisible] = useState(false);
  // Cargando inicio de sesión con correo.
  const [loading, setLoading] = useState(false);
  // Cargando inicio de sesión con Google.
  const [googleLoading, setGoogleLoading] = useState(false);
  // Cargando inicio de sesión con Apple.
  const [appleLoading, setAppleLoading] = useState(false);
  // Si el dispositivo permite Apple Sign-In.
  const [appleDisponible, setAppleDisponible] = useState(false);
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Función para guardar la sesión local de Apple.
  const { establecerSesionLocal } = useAuth();

  // Al abrir la pantalla se comprueba si Apple Sign-In está disponible.
  useEffect(() => {
    // Comprueba si Apple está disponible y guarda el resultado.
    esAppleDisponible().then(setAppleDisponible);
  }, []);

  // Muestra u oculta la contraseña.
  const togglePasswordVisibility = () => {
    // Invierte el valor: si se veía la oculta y viceversa.
    setPasswordVisible(!passwordVisible);
  };

  // Inicia sesión con correo y contraseña en Firebase y muestra errores entendibles.
  const iniciarSesion = async () => {
    // Si el correo o la contraseña están vacíos, muestra un error y no sigue.
    if (!email.trim() || !password.trim()) {
      Alert.alert("Error", "Por favor ingrese su correo electrónico y contraseña");
      return;
    }

    // Activa el indicador de carga.
    setLoading(true);

    try {
      // Pide a Firebase iniciar sesión con el correo (sin espacios) y la contraseña.
      await signInWithEmailAndPassword(auth, email.trim(), password);
      // Avisa que el inicio de sesión fue exitoso.
      Alert.alert("Éxito", "Inicio de sesión exitoso");
      // Va a la pantalla de inicio.
      router.replace("/");
    } catch (error: any) {
      // Mensaje de error por defecto.
      let mensaje = "Correo electrónico o contraseña incorrectos";
      // Cambia el mensaje según el código de error de Firebase.
      if (error.code === "auth/user-not-found") mensaje = "No existe una cuenta con este correo";
      else if (error.code === "auth/wrong-password") mensaje = "Contraseña incorrecta";
      else if (error.code === "auth/invalid-email") mensaje = "Correo electrónico inválido";
      else if (error.code === "auth/too-many-requests") mensaje = "Demasiados intentos. Intenta más tarde";
      // Muestra el mensaje de error.
      Alert.alert("Error", mensaje);
    } finally {
      // Al terminar, quita el indicador de carga.
      setLoading(false);
    }
  };

  // Inicia sesión con Google.
  const iniciarConGoogle = async () => {
    // Activa el indicador de carga de Google.
    setGoogleLoading(true);

    try {
      // Abre el inicio de sesión de Google.
      const user = await iniciarSesionConGoogle();

      // Si hay usuario, avisa y va a la pantalla de inicio.
      if (user) {
        Alert.alert("Éxito", "Inicio de sesión con Google exitoso");
        router.replace("/");
      }
    } catch (error) {
      // Si el error no fue una cancelación, muestra el mensaje.
      if (!esCancelacionGoogle(error)) {
        Alert.alert("Error", mensajeErrorGoogle(error));
      }
    } finally {
      // Quita el indicador de carga de Google.
      setGoogleLoading(false);
    }
  };

  // Inicia sesión con Apple y guarda la sesión local.
  const iniciarConApple = async () => {
    // Activa el indicador de carga de Apple.
    setAppleLoading(true);

    try {
      // Abre el inicio de sesión de Apple.
      const datos = await iniciarSesionConApple();

      // Si devolvió datos, guarda la sesión local y avisa.
      if (datos) {
        establecerSesionLocal(datos);
        Alert.alert("Éxito", "Inicio de sesión con Apple exitoso");
      }
    } catch (error) {
      // Si el error no fue una cancelación, muestra el mensaje.
      if (!esCancelacionApple(error)) {
        Alert.alert("Error", mensajeErrorApple(error));
      }
    } finally {
      // Quita el indicador de carga de Apple.
      setAppleLoading(false);
    }
  };

  // Navega a la pantalla para recuperar la contraseña.
  const irARestablecer = () => {
    // Abre la pantalla de recuperar contraseña.
    router.push("/reset-password");
  };

  // Interfaz de la pantalla.
  return (
    // Evita que el teclado tape los campos (en iOS agrega espacio, en Android cambia la altura).
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Burbujas de colores que flotan en el fondo. */}
      <BurbujaAnimada color={MARCA.rosa} tamano={300} estilo={{ top: -90, right: -80 }} retraso={0} />
      <BurbujaAnimada color={MARCA.turquesa} tamano={180} estilo={{ top: 160, left: -70 }} retraso={600} />
      <BurbujaAnimada color={MARCA.rosa} tamano={220} estilo={{ bottom: -60, right: -40 }} retraso={1200} />

      {/* Contenido desplazable. */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Cabecera con la marca: entra primero con un zoom con rebote. */}
        <Animated.View entering={ZoomIn.duration(700).springify().damping(12)} style={styles.hero}>
          {/* Logo: huella dentro de un cuadro blanco con aro turquesa. */}
          <View style={styles.logoAro}>
            <View style={styles.logoWrap}>
              <Ionicons name="paw" size={38} color={MARCA.granate} />
            </View>
          </View>
          {/* Nombre de la app. */}
          <Text style={styles.marca}>FichaVet</Text>
          {/* Lema. */}
          <Text style={styles.lema}>Gestión clínica veterinaria</Text>
        </Animated.View>

        {/* Tarjeta blanca con el formulario: sube desde abajo. */}
        <Animated.View entering={FadeInUp.delay(250).duration(700).springify().damping(16)} style={styles.card}>
          {/* Título de bienvenida. */}
          <Animated.Text entering={FadeInRight.delay(450).duration(500)} style={styles.title}>
            ¡Bienvenido!
          </Animated.Text>
          {/* Subtítulo. */}
          <Animated.Text entering={FadeInRight.delay(550).duration(500)} style={styles.subtitle}>
            Inicia sesión para continuar
          </Animated.Text>

          {/* Campo del correo electrónico: entra desde la izquierda. */}
          <Animated.View entering={FadeInLeft.delay(650).duration(500)}>
            <Text style={styles.label}>Correo electrónico</Text>
            {/* Contenedor del campo; se resalta si tiene el foco. */}
            <View style={[styles.inputWrapper, focusedInput === "email" && styles.inputFocused]}>
              {/* Icono de sobre (granate cuando el campo tiene el foco). */}
              <Ionicons
                name="mail-outline"
                size={20}
                color={focusedInput === "email" ? MARCA.granate : "#9aa0a6"}
                style={styles.inputIcon}
              />
              {/* Campo de texto del correo. */}
              <TextInput
                style={styles.input}
                placeholder="tucorreo@ejemplo.com"
                placeholderTextColor="#9aa0a6"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                onFocus={() => setFocusedInput("email")}
                onBlur={() => setFocusedInput(null)}
              />
            </View>
          </Animated.View>

          {/* Campo de la contraseña con botón para mostrarla/ocultarla. */}
          <Animated.View entering={FadeInLeft.delay(750).duration(500)}>
            <Text style={styles.label}>Contraseña</Text>
            {/* Contenedor del campo; se resalta si tiene el foco. */}
            <View style={[styles.inputWrapper, focusedInput === "password" && styles.inputFocused]}>
              {/* Icono de candado. */}
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={focusedInput === "password" ? MARCA.granate : "#9aa0a6"}
                style={styles.inputIcon}
              />
              {/* Campo de texto de la contraseña; Enter inicia sesión. */}
              <TextInput
                style={styles.input}
                placeholder="Ingresa tu contraseña"
                placeholderTextColor="#9aa0a6"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!passwordVisible}
                onFocus={() => setFocusedInput("password")}
                onBlur={() => setFocusedInput(null)}
                onSubmitEditing={iniciarSesion}
              />
              {/* Botón del ojo para mostrar/ocultar la contraseña. */}
              <TouchableOpacity
                onPress={togglePasswordVisibility}
                style={styles.eyeButton}
                hitSlop={10}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={passwordVisible ? "eye-off-outline" : "eye-outline"}
                  size={20}
                  color="#9aa0a6"
                />
              </TouchableOpacity>
            </View>
          </Animated.View>

          {/* Enlace para recuperar la contraseña, alineado a la derecha. */}
          <Animated.View entering={FadeIn.delay(850).duration(400)}>
            <TouchableOpacity activeOpacity={0.8} onPress={irARestablecer} style={styles.olvidasteWrap}>
              <Text style={styles.olvidaste}>¿Olvidaste tu contraseña?</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Botón principal: aparece con un zoom. */}
          <Animated.View entering={ZoomIn.delay(900).duration(500).springify()}>
            <Pressable
              onPress={iniciarSesion}
              disabled={loading}
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Text style={styles.buttonText}>Iniciar sesión</Text>
                  <Ionicons name="arrow-forward" size={20} color="#fff" />
                </>
              )}
            </Pressable>
          </Animated.View>

          {/* Separador "o continúa con". */}
          <Animated.View entering={FadeIn.delay(1000).duration(400)} style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o continúa con</Text>
            <View style={styles.dividerLine} />
          </Animated.View>

          {/* Botón para continuar con Google. */}
          <Animated.View entering={FadeInUp.delay(1100).duration(500)}>
            <Pressable
              style={({ pressed }) => [styles.googleButton, pressed && styles.buttonPressed]}
              onPress={iniciarConGoogle}
              disabled={googleLoading || loading}
            >
              {googleLoading ? (
                <ActivityIndicator color={MARCA.granate} size="small" />
              ) : (
                <>
                  <AntDesign name="google" size={20} color="#DB4437" />
                  <Text style={styles.googleButtonText}>Continuar con Google</Text>
                </>
              )}
            </Pressable>
          </Animated.View>

          {/* Botón de Apple (solo si está disponible en el dispositivo). */}
          {appleDisponible && (
            <View style={styles.appleButtonWrap}>
              {appleLoading ? (
                <ActivityIndicator color="#111827" size="small" />
              ) : (
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                  buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                  cornerRadius={16}
                  style={styles.appleButton}
                  onPress={iniciarConApple}
                />
              )}
            </View>
          )}

          {/* Enlace para ir a la pantalla de registro. */}
          <Animated.View entering={FadeIn.delay(1200).duration(500)} style={styles.registroFila}>
            <Text style={styles.registroTexto}>¿No tienes cuenta?</Text>
            <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/register")}>
              <Text style={styles.registroEnlace}> Regístrate</Text>
            </TouchableOpacity>
          </Animated.View>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Burbuja decorativa que "respira": crece, sube y cambia de opacidad en bucle.
function BurbujaAnimada({
  color,
  tamano,
  estilo,
  retraso,
}: {
  color: string;
  tamano: number;
  estilo: ViewStyle;
  retraso: number;
}) {
  // Progreso del movimiento (0 → 1 → 0 sin fin).
  const p = useSharedValue(0);

  // Inicia el bucle al montar la burbuja.
  useEffect(() => {
    p.value = withDelay(
      retraso,
      withRepeat(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.sin) }), -1, true)
    );
  }, [p, retraso]);

  // Estilo animado: escala, desplazamiento vertical y opacidad.
  const animado = useAnimatedStyle(() => ({
    opacity: 0.18 + p.value * 0.17,
    transform: [{ scale: 1 + p.value * 0.15 }, { translateY: p.value * -20 }],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: "absolute", width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: color },
        estilo,
        animado,
      ]}
    />
  );
}

// Estilos de la pantalla.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: MARCA.granateOscuro,
    overflow: "hidden",
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 22,
    paddingVertical: 40,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  hero: {
    alignItems: "center",
    marginBottom: 26,
  },
  logoAro: {
    padding: 5,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: MARCA.turquesa,
    marginBottom: 14,
  },
  logoWrap: {
    width: 76,
    height: 76,
    backgroundColor: "#ffffff",
    borderRadius: 24,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 8,
  },
  marca: {
    fontSize: fs(34),
    fontWeight: "800",
    color: "#ffffff",
    letterSpacing: 0.5,
  },
  lema: {
    fontSize: fs(14),
    color: "rgba(255,255,255,0.75)",
    marginTop: 4,
    letterSpacing: 0.3,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 28,
    padding: 26,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.35,
    shadowRadius: 30,
    elevation: 14,
  },
  title: {
    fontSize: fs(26),
    fontWeight: "800",
    color: "#1f2937",
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fs(15),
    color: "#6b7280",
    marginBottom: 24,
  },
  label: {
    marginBottom: 8,
    fontSize: fs(13),
    color: "#4b5563",
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#f7f5f5",
    borderWidth: 1.5,
    borderColor: "#ece6e6",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 16,
  },
  inputIcon: {
    marginTop: 1,
  },
  input: {
    flex: 1,
    fontSize: fs(16),
    color: "#111827",
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  eyeButton: {
    padding: 2,
  },
  inputFocused: {
    borderColor: MARCA.granate,
    backgroundColor: "#ffffff",
    shadowColor: MARCA.rosa,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 3,
  },
  olvidasteWrap: {
    alignSelf: "flex-end",
    marginTop: -6,
    marginBottom: 18,
  },
  olvidaste: {
    color: MARCA.rosa,
    fontWeight: "700",
    fontSize: fs(13),
  },
  button: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
    backgroundColor: MARCA.granate,
    borderRadius: 16,
    paddingVertical: 16,
    shadowColor: MARCA.granate,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  buttonPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.97 }],
  },
  buttonText: {
    color: "#ffffff",
    fontSize: fs(17),
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
    marginBottom: 16,
    gap: 12,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#ece6e6",
  },
  dividerText: {
    color: "#9aa0a6",
    fontSize: fs(12),
    fontWeight: "600",
  },
  googleButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1.5,
    borderColor: "#ece6e6",
    borderRadius: 16,
    paddingVertical: 14,
  },
  googleButtonText: {
    color: "#1f2937",
    fontSize: fs(16),
    fontWeight: "700",
  },
  appleButtonWrap: {
    marginTop: 12,
    minHeight: 48,
    justifyContent: "center",
  },
  appleButton: {
    width: "100%",
    height: 48,
  },
  registroFila: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 22,
  },
  registroTexto: {
    color: "#6b7280",
    fontSize: fs(14),
  },
  registroEnlace: {
    color: MARCA.granate,
    fontWeight: "800",
    fontSize: fs(14),
  },
});
