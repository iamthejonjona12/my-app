// Pantalla de registro: crea una cuenta con correo y contraseña o con Google.
// Estilo elegante: encabezado oscuro con brillos, hoja blanca que sube desde
// abajo, títulos con letra serif y animación suave al entrar.

// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  TextInput,
  StyleSheet,
  Text,
  Alert,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  Animated,
  Easing,
  TextInputProps,
} from "react-native";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "../firebaseConfig";
import { useRouter } from "expo-router";
import { AntDesign, Ionicons } from "@expo/vector-icons";
import {
  esCancelacionGoogle,
  iniciarSesionConGoogle,
  mensajeErrorGoogle,
} from "../lib/google-auth";

// ---------- Paleta de colores ----------
const C = {
  tinta: "#0E0B2B",          // fondo oscuro del encabezado
  tintaSuave: "#1C1745",
  brilloUno: "rgba(124, 58, 237, 0.45)",
  brilloDos: "rgba(79, 70, 229, 0.40)",
  primario: "#5B4FE9",
  primarioOscuro: "#4338CA",
  acento: "#C4B5FD",         // lila claro para detalles sobre fondo oscuro
  superficie: "#FFFFFF",
  campo: "#F5F6FA",
  texto: "#0F172A",
  textoSecundario: "#64748B",
  textoTenue: "#A0A8B8",
  borde: "#E6E8EF",
  error: "#E11D48",
  errorSuave: "#FFF1F3",
  exito: "#10B981",
  aviso: "#F59E0B",
};

// Letra serif para los títulos (da un toque elegante).
const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "serif" });

const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Errores = Partial<Record<"nombre" | "email" | "password" | "confirm", string>>;

// ---------- Seguridad de la contraseña (0 a 4) ----------
function seguridadContrasena(pass: string) {
  let puntos = 0;
  if (pass.length >= 6) puntos++;
  if (pass.length >= 10) puntos++;
  if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) puntos++;
  if (/\d/.test(pass) || /[^A-Za-z0-9]/.test(pass)) puntos++;
  const niveles = [
    { texto: "Muy débil", color: C.error },
    { texto: "Débil", color: C.error },
    { texto: "Aceptable", color: C.aviso },
    { texto: "Segura", color: C.exito },
    { texto: "Muy segura", color: C.exito },
  ];
  return { puntos, ...niveles[puntos] };
}

// ---------- Campo de texto reutilizable ----------
type CampoProps = TextInputProps & {
  etiqueta: string;
  icono: keyof typeof Ionicons.glyphMap;
  error?: string;
  esContrasena?: boolean;
  inputRef?: React.RefObject<TextInput>;
};

function Campo({ etiqueta, icono, error, esContrasena, inputRef, ...props }: CampoProps) {
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  // Animación del borde al enfocar (0 = normal, 1 = enfocado).
  const foco = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(foco, {
      toValue: enfocado ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [enfocado]);

  const colorBorde = error
    ? C.error
    : foco.interpolate({ inputRange: [0, 1], outputRange: [C.campo, C.primario] });
  const fondo = error
    ? C.errorSuave
    : foco.interpolate({ inputRange: [0, 1], outputRange: [C.campo, C.superficie] });
  const colorIcono = error ? C.error : enfocado ? C.primario : C.textoTenue;

  return (
    <View style={styles.campo}>
      <Text style={[styles.etiqueta, enfocado && { color: C.primario }]}>{etiqueta}</Text>
      <Animated.View style={[styles.inputWrapper, { borderColor: colorBorde, backgroundColor: fondo }]}>
        <Ionicons name={icono} size={18} color={colorIcono} />
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholderTextColor={C.textoTenue}
          selectionColor={C.primario}
          secureTextEntry={esContrasena && !visible}
          onFocus={() => setEnfocado(true)}
          onBlur={() => setEnfocado(false)}
          accessibilityLabel={etiqueta}
          {...props}
        />
        {esContrasena && (
          <Pressable
            onPress={() => setVisible(!visible)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
          >
            <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={19} color={C.textoTenue} />
          </Pressable>
        )}
      </Animated.View>
      {!!error && (
        <View style={styles.errorFila}>
          <Ionicons name="alert-circle" size={13} color={C.error} />
          <Text style={styles.errorTexto}>{error}</Text>
        </View>
      )}
    </View>
  );
}

// ---------- Pantalla de registro ----------
export default function Register() {
  const [nombre, setNombre] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errores, setErrores] = useState<Errores>({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const router = useRouter();

  const refEmail = useRef<TextInput>(null);
  const refPassword = useRef<TextInput>(null);
  const refConfirm = useRef<TextInput>(null);

  // Animación de entrada: la hoja sube y aparece.
  const entrada = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(entrada, {
      toValue: 1,
      duration: 650,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, []);
  const animHoja = {
    opacity: entrada,
    transform: [{ translateY: entrada.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }],
  };

  const ocupado = loading || googleLoading;
  const seguridad = useMemo(() => seguridadContrasena(password), [password]);
  const coinciden = confirmPassword.length > 0 && confirmPassword === password;

  const limpiarError = (campo: keyof Errores) =>
    setErrores((prev) => ({ ...prev, [campo]: undefined }));

  const validar = () => {
    const e: Errores = {};
    if (!nombre.trim()) e.nombre = "Ingresa tu nombre completo";
    if (!email.trim()) e.email = "Ingresa tu correo";
    else if (!REGEX_CORREO.test(email.trim())) e.email = "El formato del correo no es válido";
    if (!password) e.password = "Crea una contraseña";
    else if (password.length < 6) e.password = "Debe tener al menos 6 caracteres";
    if (!confirmPassword) e.confirm = "Repite tu contraseña";
    else if (password !== confirmPassword) e.confirm = "Las contraseñas no coinciden";
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const registrar = async () => {
    if (!validar()) return;
    setLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: nombre.trim() });
      Alert.alert("¡Bienvenido!", "Tu cuenta se creó correctamente.");
      router.replace("/");
    } catch (error: any) {
      if (error.code === "auth/email-already-in-use") setErrores({ email: "Este correo ya está registrado" });
      else if (error.code === "auth/invalid-email") setErrores({ email: "Correo electrónico inválido" });
      else if (error.code === "auth/weak-password") setErrores({ password: "Contraseña muy débil (mínimo 6 caracteres)" });
      else Alert.alert("No se pudo crear la cuenta", "Revisa tu conexión e inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  const iniciarConGoogle = async () => {
    setGoogleLoading(true);
    try {
      const user = await iniciarSesionConGoogle();
      if (user) {
        Alert.alert("¡Bienvenido!", "Tu cuenta de Google se vinculó correctamente.");
        router.replace("/");
      }
    } catch (error) {
      if (!esCancelacionGoogle(error)) Alert.alert("Error", mensajeErrorGoogle(error));
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar barStyle="light-content" backgroundColor={C.tinta} />

      {/* Brillos decorativos del encabezado oscuro */}
      <View style={[styles.brillo, styles.brilloUno]} />
      <View style={[styles.brillo, styles.brilloDos]} />
      <View style={styles.anillo} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Encabezado */}
        <View style={styles.header}>
          <View style={styles.logoWrap}>
            <Text style={styles.logo}>M</Text>
          </View>
          <Text style={styles.kicker}>BIENVENIDO</Text>
          <Text style={styles.title}>Crea tu cuenta</Text>
          <Text style={styles.subtitle}>Únete en menos de un minuto.</Text>
        </View>

        {/* Hoja blanca con el formulario */}
        <Animated.View style={[styles.hoja, animHoja]}>
          <View style={styles.asa} />

          <Campo
            etiqueta="Nombre completo"
            icono="person-outline"
            placeholder="Juan Pérez"
            value={nombre}
            onChangeText={(t) => { setNombre(t); limpiarError("nombre"); }}
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            onSubmitEditing={() => refEmail.current?.focus()}
            error={errores.nombre}
          />

          <Campo
            inputRef={refEmail}
            etiqueta="Correo electrónico"
            icono="mail-outline"
            placeholder="tucorreo@ejemplo.com"
            value={email}
            onChangeText={(t) => { setEmail(t); limpiarError("email"); }}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            onSubmitEditing={() => refPassword.current?.focus()}
            error={errores.email}
          />

          <Campo
            inputRef={refPassword}
            etiqueta="Contraseña"
            icono="lock-closed-outline"
            placeholder="Mínimo 6 caracteres"
            value={password}
            onChangeText={(t) => { setPassword(t); limpiarError("password"); }}
            esContrasena
            autoCapitalize="none"
            autoComplete="password-new"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => refConfirm.current?.focus()}
            error={errores.password}
          />

          {/* Medidor de seguridad */}
          {password.length > 0 && !errores.password && (
            <View style={styles.medidor}>
              <View style={styles.medidorBarras}>
                {[0, 1, 2, 3].map((i) => (
                  <View
                    key={i}
                    style={[styles.medidorBarra, { backgroundColor: i < seguridad.puntos ? seguridad.color : C.borde }]}
                  />
                ))}
              </View>
              <Text style={[styles.medidorTexto, { color: seguridad.color }]}>{seguridad.texto}</Text>
            </View>
          )}

          <Campo
            inputRef={refConfirm}
            etiqueta="Confirmar contraseña"
            icono={coinciden ? "checkmark-circle-outline" : "shield-checkmark-outline"}
            placeholder="Repite tu contraseña"
            value={confirmPassword}
            onChangeText={(t) => { setConfirmPassword(t); limpiarError("confirm"); }}
            esContrasena
            autoCapitalize="none"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={registrar}
            error={errores.confirm}
          />

          {/* Botón principal */}
          <Pressable
            onPress={registrar}
            disabled={ocupado}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              pressed && { backgroundColor: C.primarioOscuro, transform: [{ scale: 0.985 }] },
              ocupado && styles.deshabilitado,
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <View style={styles.buttonFila}>
                <Text style={styles.buttonText}>Crear cuenta</Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </View>
            )}
          </Pressable>

          {/* Separador */}
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o continúa con</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Botón de Google */}
          <Pressable
            onPress={iniciarConGoogle}
            disabled={ocupado}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.googleButton,
              pressed && { backgroundColor: C.campo },
              ocupado && styles.deshabilitado,
            ]}
          >
            {googleLoading ? (
              <ActivityIndicator color={C.primario} size="small" />
            ) : (
              <>
                <AntDesign name="google" size={18} color="#DB4437" />
                <Text style={styles.googleButtonText}>Google</Text>
              </>
            )}
          </Pressable>

          {/* Pie */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>¿Ya tienes una cuenta?</Text>
            <Pressable onPress={() => router.replace("/login")} hitSlop={8}>
              <Text style={styles.footerLink}>Inicia sesión</Text>
            </Pressable>
          </View>

          <Text style={styles.legal}>
            Al registrarte aceptas los <Text style={styles.legalLink}>Términos</Text> y la{" "}
            <Text style={styles.legalLink}>Política de privacidad</Text>.
          </Text>
        </Animated.View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ---------- Estilos ----------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.tinta,
  },

  // Decoración del fondo oscuro
  brillo: {
    position: "absolute",
    borderRadius: 999,
  },
  brilloUno: {
    width: 300,
    height: 300,
    backgroundColor: C.brilloUno,
    top: -120,
    right: -90,
  },
  brilloDos: {
    width: 240,
    height: 240,
    backgroundColor: C.brilloDos,
    top: 60,
    left: -130,
  },
  anillo: {
    position: "absolute",
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: "rgba(196, 181, 253, 0.18)",
    top: 40,
    right: 30,
  },

  scrollContent: {
    flexGrow: 1,
  },

  // Encabezado
  header: {
    paddingTop: 72,
    paddingHorizontal: 28,
    paddingBottom: 36,
  },
  logoWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 28,
  },
  logo: {
    fontFamily: SERIF,
    fontSize: fs(22),
    fontWeight: "700",
    color: "#FFFFFF",
  },
  kicker: {
    fontSize: fs(11),
    fontWeight: "700",
    letterSpacing: 2.5,
    color: C.acento,
    marginBottom: 8,
  },
  title: {
    fontFamily: SERIF,
    fontSize: fs(34),
    fontWeight: "600",
    color: "#FFFFFF",
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 8,
    fontSize: fs(15),
    color: "rgba(255,255,255,0.62)",
  },

  // Hoja blanca
  hoja: {
    flexGrow: 1,
    backgroundColor: C.superficie,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 36,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 12,
  },
  asa: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.borde,
    marginBottom: 22,
  },

  // Campos
  campo: {
    marginBottom: 16,
  },
  etiqueta: {
    fontSize: fs(12.5),
    fontWeight: "600",
    color: C.textoSecundario,
    marginBottom: 7,
    marginLeft: 2,
  },
  inputWrapper: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  input: {
    flex: 1,
    fontSize: fs(15.5),
    color: C.texto,
    paddingVertical: 0,
  },
  errorFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
    marginLeft: 2,
  },
  errorTexto: {
    fontSize: fs(12.5),
    color: C.error,
    fontWeight: "500",
  },

  // Medidor
  medidor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: -6,
    marginBottom: 16,
    marginHorizontal: 2,
  },
  medidorBarras: {
    flex: 1,
    flexDirection: "row",
    gap: 5,
  },
  medidorBarra: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  medidorTexto: {
    fontSize: fs(11.5),
    fontWeight: "600",
    minWidth: 70,
    textAlign: "right",
  },

  // Botón principal
  button: {
    height: 56,
    marginTop: 8,
    borderRadius: 16,
    backgroundColor: C.primario,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: C.primario,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 6,
  },
  buttonFila: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: fs(16),
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  deshabilitado: {
    opacity: 0.6,
  },

  // Separador
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 22,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: "#CBD2DE",
  },
  dividerText: {
    fontSize: fs(12),
    color: C.textoTenue,
  },

  // Botón de Google
  googleButton: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.borde,
    backgroundColor: C.superficie,
  },
  googleButtonText: {
    fontSize: fs(15),
    fontWeight: "600",
    color: C.texto,
  },

  // Pie
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 6,
    marginTop: 26,
  },
  footerText: {
    fontSize: fs(14),
    color: C.textoSecundario,
  },
  footerLink: {
    fontSize: fs(14),
    fontWeight: "700",
    color: C.primario,
  },
  legal: {
    marginTop: 14,
    fontSize: fs(11.5),
    lineHeight: fs(17),
    color: C.textoTenue,
    textAlign: "center",
    paddingHorizontal: 12,
  },
  legalLink: {
    color: C.textoSecundario,
    textDecorationLine: "underline",
  },
});
