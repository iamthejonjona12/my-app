// Inicio de sesión con Apple (solo iOS).
// Guarda localmente el id, nombre y correo que devuelve Apple, porque Apple
// solo los entrega la primera vez que el usuario autoriza la app.

// Platform permite saber en qué sistema corre la app (ios, android, web).
import { Platform } from "react-native";
// Librería de Expo para iniciar sesión con Apple.
import * as AppleAuthentication from "expo-apple-authentication";
// Almacenamiento seguro (cifrado) del teléfono.
import * as SecureStore from "expo-secure-store";

// Claves con las que se guardan los datos de Apple en el almacenamiento seguro.
const ID_KEY = "appleAuthUserId";
const NAME_KEY = "appleAuthName";
const EMAIL_KEY = "appleAuthEmail";

// Códigos de error que indican que el usuario canceló el inicio de sesión.
const CANCELACION_CODES = ["ERR_REQUEST_CANCELED", "ERR_CANCELED"];

// Datos del usuario de Apple que la app conserva.
export type DatosApple = {
  // Identificador único del usuario en Apple.
  userId: string | null;
  // Nombre completo (puede no venir).
  nombre: string | null;
  // Correo (puede no venir o estar oculto por Apple).
  email: string | null;
};

// En web se usa localStorage en lugar de SecureStore.
function obtenerLocalStorage() {
  // Accede al objeto global del navegador.
  const global = globalThis as { localStorage?: Storage };
  // Devuelve localStorage si existe.
  return global.localStorage;
}

// Lee un valor guardado (SecureStore en móvil, localStorage en web).
async function leerClave(key: string) {
  // Si es web, lee desde localStorage.
  if (Platform.OS === "web") {
    try {
      // Devuelve el valor o null si no existe.
      return obtenerLocalStorage()?.getItem(key) ?? null;
    } catch {
      // Si localStorage falla, devuelve null.
      return null;
    }
  }

  // En móvil lee desde SecureStore.
  return SecureStore.getItemAsync(key);
}

// Guarda un valor (SecureStore en móvil, localStorage en web).
async function guardarClave(key: string, value: string) {
  // Si es web, guarda en localStorage.
  if (Platform.OS === "web") {
    try {
      // Guarda el valor con su clave.
      obtenerLocalStorage()?.setItem(key, value);
    } catch {
      // Si falla, simplemente no guarda.
      return;
    }
    return;
  }

  // En móvil guarda en SecureStore.
  await SecureStore.setItemAsync(key, value);
}

// Borra un valor guardado.
async function borrarClave(key: string) {
  // Si es web, borra de localStorage.
  if (Platform.OS === "web") {
    try {
      // Borra la clave.
      obtenerLocalStorage()?.removeItem(key);
    } catch {
      return;
    }
    return;
  }

  // En móvil borra de SecureStore.
  await SecureStore.deleteItemAsync(key);
}

// Crea un Error con un código propio para poder identificarlo después.
function crearError(code: string, message: string) {
  // Crea el error con su mensaje.
  const error = new Error(message) as Error & { code: string };
  // Le asigna el código propio.
  error.code = code;
  // Devuelve el error ya armado.
  return error;
}

// Une nombre, segundo nombre y apellido en un solo texto.
function formatearNombre(
  fullName: AppleAuthentication.AppleAuthenticationFullName | null,
) {
  // Si Apple no envió el nombre, devuelve null.
  if (!fullName) {
    return null;
  }

  // Lista con nombre, segundo nombre y apellido.
  const nombre = [
    fullName.givenName,
    fullName.middleName,
    fullName.familyName,
  ]
    // Quita los valores vacíos.
    .filter(Boolean)
    // Los une con espacios.
    .join(" ")
    // Quita espacios sobrantes.
    .trim();

  // Usa el nombre armado, si no el apodo, y si no null.
  return nombre || fullName.nickname || null;
}

// Guarda en el dispositivo los datos que entregó Apple en el inicio de sesión.
async function guardarDatosApple(
  credential: AppleAuthentication.AppleAuthenticationCredential,
) {
  // Arma el nombre completo con lo que envió Apple.
  const nombre = formatearNombre(credential.fullName);

  // Lista de tareas de guardado; el id siempre se guarda.
  const tareas: Promise<void>[] = [
    guardarClave(ID_KEY, credential.user),
  ];

  // Si hay nombre, también se guarda.
  if (nombre) {
    tareas.push(guardarClave(NAME_KEY, nombre));
  }

  // Si hay correo, también se guarda.
  if (credential.email) {
    tareas.push(guardarClave(EMAIL_KEY, credential.email));
  }

  // Ejecuta todas las tareas de guardado a la vez.
  await Promise.all(tareas);
}

// Indica si Apple Sign-In está disponible (solo en iOS compatibles).
export async function esAppleDisponible() {
  // Si no es iOS, Apple Sign-In no está disponible.
  if (Platform.OS !== "ios") {
    return false;
  }

  try {
    // Pregunta al sistema si el dispositivo lo soporta.
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    // Si hay error, se considera no disponible.
    return false;
  }
}

// Recupera los datos de Apple guardados previamente en el dispositivo.
export async function obtenerDatosApple(): Promise<DatosApple> {
  // Lee los tres datos a la vez.
  const [userId, nombre, email] = await Promise.all([
    leerClave(ID_KEY),
    leerClave(NAME_KEY),
    leerClave(EMAIL_KEY),
  ]);

  // Devuelve los datos en un objeto.
  return { userId, nombre, email };
}

// Abre el diálogo de Apple, guarda los datos obtenidos y los devuelve.
export async function iniciarSesionConApple(): Promise<DatosApple | null> {
  // Si no es iOS, lanza un error.
  if (Platform.OS !== "ios") {
    throw crearError(
      "apple/not-supported",
      "Iniciar sesión con Apple solo está disponible en iOS.",
    );
  }

  // Si el dispositivo no lo soporta, lanza un error.
  if (!(await esAppleDisponible())) {
    throw crearError(
      "apple/not-available",
      "Iniciar sesión con Apple no está disponible en este dispositivo.",
    );
  }

  // Abre el diálogo de Apple pidiendo nombre y correo.
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
  });

  // Guarda los datos recibidos en el dispositivo.
  await guardarDatosApple(credential);

  // Vuelve a leer los datos guardados (incluye los de inicios anteriores).
  const datos = await obtenerDatosApple();

  // Si no hay id de usuario, lanza un error.
  if (!datos.userId) {
    throw crearError(
      "apple/missing-user",
      "Apple no devolvió un identificador de usuario válido.",
    );
  }

  // Devuelve los datos del usuario.
  return datos;
}

// Borra los datos de Apple guardados (cierre de sesión).
export async function cerrarSesionApple() {
  // Borra los tres datos guardados a la vez.
  await Promise.all([
    borrarClave(ID_KEY),
    borrarClave(NAME_KEY),
    borrarClave(EMAIL_KEY),
  ]);
}

// Devuelve true si el error se produjo porque el usuario canceló.
export function esCancelacionApple(error: unknown) {
  // Si el error no es un objeto, no es una cancelación.
  if (typeof error !== "object" || error === null) {
    return false;
  }

  // Obtiene el código del error.
  const code = (error as { code?: string }).code;
  // Es cancelación si el código está en la lista.
  return code !== undefined && CANCELACION_CODES.includes(code);
}

// Traduce el código de error de Apple a un mensaje entendible para el usuario.
export function mensajeErrorApple(error: unknown) {
  // Obtiene el código del error (si existe).
  const code = (error as { code?: string })?.code;

  // Cada if devuelve un mensaje distinto según el código del error.
  if (code === "apple/not-supported") {
    return "Iniciar sesión con Apple solo está disponible en dispositivos iOS.";
  }

  if (code === "apple/not-available") {
    return "Iniciar sesión con Apple no está disponible en este dispositivo. Verifica que tengas sesión en iCloud.";
  }

  if (code === "apple/missing-user") {
    return "No se pudo obtener tu identificador de Apple. Inténtalo de nuevo.";
  }

  if (code === "ERR_REQUEST_FAILED" || code === "ERR_REQUEST_UNKNOWN") {
    return "Apple no pudo completar el inicio de sesión. Inténtalo de nuevo.";
  }

  if (code === "ERR_INVALID_RESPONSE") {
    return "La respuesta de Apple no es válida. Inténtalo de nuevo.";
  }

  if (code === "ERR_INVALID_OPERATION") {
    return "La operación con Apple no está permitida en este momento.";
  }

  // Mensaje por defecto para cualquier otro error.
  return "No se pudo iniciar sesión con Apple. Inténtalo de nuevo.";
}
