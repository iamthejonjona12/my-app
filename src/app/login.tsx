import React, { useState } from "react";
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
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "../firebaseConfig";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedInput, setFocusedInput] = useState<"email" | "password" | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const togglePasswordVisibility = () => {
    setPasswordVisible(!passwordVisible);
  };

  const iniciarSesion = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Error", "Por favor ingrese su correo electrÃ³nico y contraseÃ±a");
      return;
    }

    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      Alert.alert("Ã?xito", "Inicio de sesiÃ³n exitoso");
      router.replace("/");
    } catch (error: any) {
      let mensaje = "Correo electrÃ³nico o contraseÃ±a incorrectos";
      if (error.code === "auth/user-not-found") mensaje = "No existe una cuenta con este correo";
      else if (error.code === "auth/wrong-password") mensaje = "ContraseÃ±a incorrecta";
      else if (error.code === "auth/invalid-email") mensaje = "Correo electrÃ³nico invÃ¡lido";
      else if (error.code === "auth/too-many-requests") mensaje = "Demasiados intentos. Intenta mÃ¡s tarde";
      Alert.alert("Error", mensaje);
    } finally {
      setLoading(false);
    }
  };

  const irARestablecer = () => {
    router.push("/reset-password");
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.bgGlowOne} />
      <View style={styles.bgGlowTwo} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.logoWrap}>
            <Text style={styles.logo}>M</Text>
          </View>

          <Text style={styles.title}>Bienvenido</Text>
          <Text style={styles.subtitle}>Inicia sesiÃ³n para continuar</Text>

          <Text style={styles.label}>Correo electrÃ³nico</Text>
          <TextInput
            style={[styles.input, focusedInput === "email" && styles.inputFocused]}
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

          <Text style={styles.label}>ContraseÃ±a</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={togglePasswordVisibility}
          >
            <TextInput
              style={[styles.input, focusedInput === "password" && styles.inputFocused]}
              placeholder="â?¢â?¢â?¢â?¢â?¢â?¢â?¢â?¢"
              placeholderTextColor="#9aa0a6"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!passwordVisible}
              onFocus={() => setFocusedInput("password")}
              onBlur={() => setFocusedInput(null)}
            />
            <Ionicons
              name={passwordVisible ? "eye-off-outline" : "eye-outline"}
              size={20}
              color="#9aa0a6"
              style={styles.eyeIcon}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={iniciarSesion} activeOpacity={0.9} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.buttonText}>Iniciar sesiÃ³n</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.8} onPress={irARestablecer}>
            <Text style={styles.footer}>Â¿Olvidaste tu contraseÃ±a?</Text>
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/register")}>
            <Text style={styles.footer}>Â¿No tienes cuenta? RegÃ­strate</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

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
  logoWrap: {
    width: 72,
    height: 72,
    backgroundColor: "#eef2ff",
    borderRadius: 22,
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#4f46e5",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 6,
  },
  logo: {
    fontSize: 30,
    fontWeight: "800",
    color: "#4f46e5",
    textAlign: "center",
  },
  title: {
    fontSize: 32,
    fontWeight: "800",
    color: "#1f2937",
    textAlign: "center",
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 15,
    color: "#6b7280",
    textAlign: "center",
    marginBottom: 28,
  },
  label: {
    marginBottom: 8,
    fontSize: 13,
    color: "#4b5563",
    fontWeight: "700",
    letterSpacing: 0.2,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 18,
  },
  input: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
  },
  eyeIcon: {
    marginLeft: 8,
  },
  inputFocused: {
    borderColor: "#818cf8",
    backgroundColor: "#ffffff",
    shadowColor: "#818cf8",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 3,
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
    fontSize: 17,
    fontWeight: "700",
    letterSpacing: 0.3,
  },
  footer: {
    marginTop: 22,
    textAlign: "center",
    color: "#4f46e5",
    fontWeight: "700",
    fontSize: 14,
  },
});
