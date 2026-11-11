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
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { auth } from "../firebaseConfig";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [nombre, setNombre] = useState("");
  const [focusedInput, setFocusedInput] = useState<"email" | "password" | "confirm" | "nombre" | null>(null);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmPasswordVisible, setConfirmPasswordVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const togglePasswordVisibility = () => {
    setPasswordVisible(!passwordVisible);
  };

  const toggleConfirmPasswordVisibility = () => {
    setConfirmPasswordVisible(!confirmPasswordVisible);
  };

  const registrar = async () => {
    if (!email.trim() || !password.trim() || !confirmPassword.trim() || !nombre.trim()) {
      Alert.alert("Error", "Por favor complete todos los campos");
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert("Error", "Las contrase√±as no coinciden");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Error", "La contrase√±a debe tener al menos 6 caracteres");
      return;
    }

    setLoading(true);

    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: nombre.trim() });
      Alert.alert("√?xito", "Cuenta creada correctamente");
      router.replace("/");
    } catch (error: any) {
      let mensaje = "No se pudo crear la cuenta";
      if (error.code === "auth/email-already-in-use") mensaje = "Este correo ya est√° registrado";
      else if (error.code === "auth/invalid-email") mensaje = "Correo electr√≥nico inv√°lido";
      else if (error.code === "auth/weak-password") mensaje = "Contrase√±a muy d√©bil (m√≠nimo 6 caracteres)";
      Alert.alert("Error", mensaje);
    } finally {
      setLoading(false);
    }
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

          <Text style={styles.title}>Crear cuenta</Text>
          <Text style={styles.subtitle}>Reg√≠strate para comenzar</Text>

          <Text style={styles.label}>Nombre completo</Text>
          <TextInput
            style={[styles.input, focusedInput === "nombre" && styles.inputFocused]}
            placeholder="Juan P√©rez"
            placeholderTextColor="#9aa0a6"
            value={nombre}
            onChangeText={setNombre}
            autoCapitalize="words"
            autoCorrect={false}
            onFocus={() => setFocusedInput("nombre")}
            onBlur={() => setFocusedInput(null)}
          />

          <Text style={styles.label}>Correo electr√≥nico</Text>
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

          <Text style={styles.label}>Contrase√±a</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={togglePasswordVisibility}
          >
            <TextInput
              style={[styles.input, focusedInput === "password" && styles.inputFocused]}
              placeholder="‚?¢‚?¢‚?¢‚?¢‚?¢‚?¢‚?¢‚?¢"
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

          <Text style={styles.label}>Confirmar contrase√±a</Text>
          <TouchableOpacity
            style={styles.inputWrapper}
            onPress={toggleConfirmPasswordVisibility}
          >
            <TextInput
              style={[styles.input, focusedInput === "confirm" && styles.inputFocused]}
              placeholder="‚?¢‚?¢‚?¢‚?¢‚?¢‚?¢‚?¢‚?¢"
              placeholderTextColor="#9aa0a6"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!confirmPasswordVisible}
              onFocus={() => setFocusedInput("confirm")}
              onBlur={() => setFocusedInput(null)}
            />
            <Ionicons
              name={confirmPasswordVisible ? "eye-off-outline" : "eye-outline"}
              size={20}
              color="#9aa0a6"
              style={styles.eyeIcon}
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.button} onPress={registrar} activeOpacity={0.9} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <Text style={styles.buttonText}>Registrarse</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity activeOpacity={0.8} onPress={() => router.replace("/login")}>
            <Text style={styles.footer}>¬øYa tienes cuenta? Inicia sesi√≥n</Text>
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
