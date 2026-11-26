// Inicio de sesión con Google conectado a Firebase Auth.
// En web usa una ventana emergente; en móvil usa el módulo nativo de Google Sign-In.

// Platform permite saber si la app corre en web, android o ios.
import { Platform } from "react-native";
// Funciones de Firebase Auth para iniciar sesión con Google.
import {
  GoogleAuthProvider,
  signInWithCredential,
  signInWithPopup,
} from "firebase/auth";
// Instancia de autenticación de Firebase.
import { auth } from "../firebaseConfig";

// Identificadores de cliente OAuth de Google (web e iOS).
const WEB_CLIENT_ID =
  "293933500070-evqsbtgu81u8h2p4qut3svlb2eb7973l.apps.googleusercontent.com";
const IOS_CLIENT_ID =
  "293933500070-5smhibcgjtr7tlufmvh6m62c0c5ejg27.apps.googleusercontent.com";

// Códigos de error para cancelación y para falta de Google Play Services.
const CANCELACION_CODES = ["SIGN_IN_CANCELLED", "-5"];
const PLAY_SERVICES_CODES = ["PLAY_SERVICES_NOT_AVAILABLE", "1"];

// Tipo del módulo nativo, que se carga de forma diferida.
type ModuloGoogle = typeof import("@react-native-google-signin/google-signin");

// Aquí se guarda el módulo nativo una vez cargado (al inicio está vacío).
let moduloGoogle: ModuloGoogle | null = null;

// Carga y configura el módulo nativo de Google la primera vez que se necesita.
// Si la compilación no lo incluye, lanza un error con código propio.
async function obtenerModuloGoogle() {
  // Si ya se cargó antes, lo reutiliza.
  if (moduloGoogle) {
    return moduloGoogle;
  }

  try {
    // Importa el módulo nativo de Google Sign-In.
    const modulo = await import("@react-native-google-signin/google-signin");
    // Configura Google Sign-In con los identificadores de cliente.
    modulo.GoogleSignin.configure({
      webClientId: WEB_CLIENT_ID,
      iosClientId: IOS_CLIENT_ID,
      // En Android el cliente OAuth se resuelve con el package name + SHA-1
      // declarados en google-services.json; androidClientId no es necesario.
      offlineAccess: false,
    });
    // Guarda el módulo para no volver a cargarlo.
    moduloGoogle = modulo;
    return modulo;
  } catch {
    // Si el módulo no existe en la compilación, crea un error con código propio.
    const error = new Error(
      "Google Sign-In no est\u00e1 disponible en esta compilaci\u00f3n.",
    ) as Error & { code: string };
    error.code = "google/native-module-missing";
    // Lanza el error para que lo maneje quien llamó a la función.
    throw error;
  }
}

// Inicia sesión con Google y devuelve el usuario de Firebase (o null si se canceló).
export async function iniciarSesionConGoogle() {
  // En web se abre una ventana emergente de Google.
  if (Platform.OS === "web") {
    const resultado = await signInWithPopup(auth, new GoogleAuthProvider());
    // Devuelve el usuario de Firebase.
    return resultado.user;
  }

  // En móvil obtiene el módulo nativo de Google.
  const { GoogleSignin } = await obtenerModuloGoogle();

  // En Android se comprueba que Google Play Services esté disponible.
  if (Platform.OS === "android") {
    await GoogleSignin.hasPlayServices({
      showPlayServicesUpdateDialog: true,
    });
  }

  // Abre la pantalla de Google para elegir la cuenta.
  const respuesta = await GoogleSignin.signIn();

  // Si se canceló o no hay token, no inicia sesión.
  if (respuesta.type !== "success" || !respuesta.data.idToken) {
    return null;
  }

  // Convierte el token de Google en una credencial de Firebase e inicia sesión.
  const credencial = GoogleAuthProvider.credential(respuesta.data.idToken);
  const resultado = await signInWithCredential(auth, credencial);
  return resultado.user;
}

// Cierra la sesión de Google en el dispositivo (no aplica en web).
export async function cerrarSesionGoogle() {
  // En web o si el módulo nunca se cargó, no hay nada que cerrar.
  if (Platform.OS === "web" || !moduloGoogle) {
    return;
  }

  try {
    // Cierra la sesión de Google en el dispositivo.
    await moduloGoogle.GoogleSignin.signOut();
  } catch {
    // Si falla, se ignora el error.
    return;
  }
}

// Devuelve true si el usuario canceló el inicio de sesión con Google.
export function esCancelacionGoogle(error: unknown) {
  // Si el error no es un objeto, no es una cancelación.
  if (typeof error !== "object" || error === null) {
    return false;
  }

  // Obtiene el código del error.
  const code = (error as { code?: string }).code;
  // Es cancelación si el código está en la lista de cancelaciones.
  return code !== undefined && CANCELACION_CODES.includes(code);
}

// Traduce los códigos de error de Google/Firebase a mensajes para el usuario.
export function mensajeErrorGoogle(error: unknown) {
  // Obtiene el código del error (si existe).
  const code = (error as { code?: string })?.code;

  // Cada if devuelve un mensaje distinto según el código del error.
  if (code === "google/native-module-missing") {
    return "Google Sign-In necesita una compilaci\u00f3n nueva de la app. Ejecuta npx expo run:android o usa una build de desarrollo.";
  }

  if (code !== undefined && PLAY_SERVICES_CODES.includes(code)) {
    return "Google Play Services no est\u00e1 disponible o est\u00e1 desactualizado.";
  }

  if (code === "10" || code === "DEVELOPER_ERROR") {
    return "La configuraci\u00f3n de Google est\u00e1 incompleta. Verifica el SHA-1 en Firebase.";
  }

  if (code === "auth/account-exists-with-different-credential") {
    return "Ya existe una cuenta con este correo usando otro m\u00e9todo de inicio de sesi\u00f3n.";
  }

  if (code === "auth/network-request-failed") {
    return "No se pudo conectar. Revisa tu conexi\u00f3n a internet.";
  }

  if (code === "auth/operation-not-allowed") {
    return "El inicio de sesi\u00f3n con Google no est\u00e1 habilitado en Firebase.";
  }

  if (code === "12500" || code === "SIGN_IN_FAILED") {
    return "Google rechaz\u00f3 el inicio de sesi\u00f3n (12500). Revisa la pantalla de consentimiento OAuth y el correo de asistencia del proyecto en Firebase.";
  }

  if (code === "7" || code === "NETWORK_ERROR") {
    return "No se pudo conectar con Google. Revisa tu conexi\u00f3n a internet.";
  }

  if (code === "auth/invalid-credential") {
    return "Firebase rechaz\u00f3 el token de Google. Verifica que el proveedor Google est\u00e9 habilitado en Firebase Authentication con el mismo ID de cliente web.";
  }

  if (code === "auth/user-disabled") {
    return "Esta cuenta est\u00e1 deshabilitada.";
  }

  // Mensaje por defecto: incluye el c\u00f3digo y el detalle para poder diagnosticar.
  const detalle = (error as { message?: string })?.message;
  console.warn("Error de Google Sign-In:", code, detalle);
  return `No se pudo iniciar sesi\u00f3n con Google. Int\u00e9ntalo de nuevo.\n\nC\u00f3digo: ${code ?? "desconocido"}${detalle ? `\n${detalle}` : ""}`;
}
