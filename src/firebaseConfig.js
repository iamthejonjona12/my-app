// Configuración e inicialización de Firebase (Realtime Database y Auth).

// Funciones para crear la app de Firebase o recuperar la existente.
import { initializeApp, getApp, getApps } from "firebase/app";
// Función para obtener la base de datos en tiempo real.
import { getDatabase } from "firebase/database";
// Funciones para la autenticación y su persistencia.
import { initializeAuth, getReactNativePersistence, getAuth } from "firebase/auth";
// Almacenamiento local del teléfono, para guardar la sesión.
import AsyncStorage from "@react-native-async-storage/async-storage";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  // Clave pública del proyecto de Firebase.
  apiKey: "AIzaSyAOoI29Gqr9-2V_IZImSYqk-mU4pr316pY",
  // Dominio usado para la autenticación.
  authDomain: "ficha-clinica-2a7be.firebaseapp.com",
  // Id del proyecto en Firebase.
  projectId: "ficha-clinica-2a7be",
  // Bucket de almacenamiento de Firebase.
  storageBucket: "ficha-clinica-2a7be.firebasestorage.app",
  // Id para mensajería (notificaciones).
  messagingSenderId: "293933500070",
  // Id de la aplicación.
  appId: "1:293933500070:web:e7c0a4df52783d9e881667",
  // Id para estadísticas (Analytics).
  measurementId: "G-CMSNCBJV6N"
};

// Initialize Firebase
// Reutiliza la app de Firebase si ya estaba inicializada (evita errores al recargar).
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
// Obtiene la base de datos de esa app.
const database = getDatabase(app);

// Auth con persistencia en AsyncStorage para que la sesión se mantenga al cerrar la app.
// Si ya estaba inicializado (o en web), se usa getAuth.
/** @type {import('firebase/auth').Auth} */
// Variable donde se guarda la instancia de autenticación.
let auth;
try {
  // Inicializa Auth guardando la sesión en AsyncStorage.
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  // Si ya estaba inicializado, solo lo obtiene.
  auth = getAuth(app);
}

// Exporta las instancias para usarlas en el resto de la app.
export { auth, database, app };
// Exporta la base de datos como valor por defecto.
export default database;