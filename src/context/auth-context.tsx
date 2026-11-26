// Contexto de autenticación: guarda el usuario con sesión activa y lo comparte con toda la app.
// Soporta sesiones de Firebase (correo, Google) y sesión local de Apple.

// Funciones de React para crear el contexto, memorizar funciones, leer el contexto, efectos y estado.
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
// Funciones de Firebase para escuchar la sesión, cerrarla y el tipo de usuario.
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
// Instancia de autenticación de Firebase.
import { auth } from '../firebaseConfig';
// Funciones para la sesión de Apple.
import { cerrarSesionApple, DatosApple, obtenerDatosApple } from '../lib/apple-auth';
// Función para cerrar la sesión de Google.
import { cerrarSesionGoogle } from '../lib/google-auth';
// Función que guarda cuál es la cuenta activa.
import { configurarCuentaActual } from '../lib/account-paths';

// Proveedor con el que el usuario inició sesión.
export type ProveedorSesion = 'google' | 'apple' | 'password' | null;

// Datos del usuario que usa la app.
export interface UsuarioApp {
  // Identificador único del usuario.
  uid: string;
  // Correo del usuario.
  email: string | null;
  // Nombre visible.
  displayName: string | null;
  // URL de la foto de perfil.
  fotoUrl: string | null;
  // Con qué proveedor inició sesión.
  proveedor: ProveedorSesion;
  // true si la sesión es local (Apple), false si es de Firebase.
  esLocal: boolean;
}

// Lo que el contexto ofrece a los componentes.
interface AuthContextValue {
  // Usuario actual o null si no hay sesión.
  user: UsuarioApp | null;
  // true mientras se comprueba la sesión.
  loading: boolean;
  // Vuelve a leer la sesión.
  recargarSesion: () => Promise<void>;
  // Crea una sesión local de Apple.
  establecerSesionLocal: (datos: DatosApple) => void;
  // Cierra la sesión.
  cerrarSesion: () => Promise<void>;
}

// Detecta con qué proveedor inició sesión un usuario de Firebase.
function proveedorDesdeFirebase(firebaseUser: User): ProveedorSesion {
  // Toma el proveedor del primer método de acceso del usuario.
  const providerId =
    firebaseUser.providerData[0]?.providerId ?? firebaseUser.providerId;

  // Cada if traduce el id del proveedor de Firebase a un nombre simple.
  if (providerId === 'google.com') {
    return 'google';
  }

  if (providerId === 'apple.com') {
    return 'apple';
  }

  if (providerId === 'password') {
    return 'password';
  }

  // Proveedor desconocido.
  return null;
}

// Convierte los datos de Apple guardados en un usuario de la app (sesión local).
function usuarioDesdeApple(datos: DatosApple): UsuarioApp | null {
  // Si no hay id de Apple, no hay usuario.
  if (!datos.userId) {
    return null;
  }

  // Arma el usuario con los datos de Apple.
  return {
    uid: `apple:${datos.userId}`,
    email: datos.email,
    displayName: datos.nombre,
    fotoUrl: null,
    proveedor: 'apple',
    esLocal: true,
  };
}

// Contexto con valores por defecto.
const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  recargarSesion: async () => {},
  establecerSesionLocal: () => {},
  cerrarSesion: async () => {},
});

// Componente que envuelve la app y mantiene el estado de la sesión.
export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Estado con el usuario actual.
  const [user, setUser] = useState<UsuarioApp | null>(null);
  // Estado de carga (empieza en true).
  const [loading, setLoading] = useState(true);

  // Decide quién es el usuario actual: primero Firebase, si no hay, la sesión local de Apple.
  const resolverSesion = useCallback(async (firebaseUser: User | null) => {
    // Si hay usuario en Firebase:
    if (firebaseUser) {
      // guarda su uid como cuenta activa,
      configurarCuentaActual(firebaseUser.uid);
      // guarda sus datos en el estado,
      setUser({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        fotoUrl: firebaseUser.photoURL,
        proveedor: proveedorDesdeFirebase(firebaseUser),
        esLocal: false,
      });
      // y termina la carga.
      setLoading(false);
      return;
    }

    // Si no hay usuario en Firebase, busca datos de Apple guardados.
    const datosApple = await obtenerDatosApple();
    // Los convierte en usuario de la app (o null).
    const usuarioApple = usuarioDesdeApple(datosApple);

    // Guarda la cuenta activa.
    configurarCuentaActual(usuarioApple?.uid);
    // Guarda el usuario en el estado.
    setUser(usuarioApple);
    // Termina la carga.
    setLoading(false);
  }, []);

  // Vuelve a leer la sesión actual (por ejemplo, después de actualizar el perfil).
  const recargarSesion = useCallback(async () => {
    // Resuelve la sesión con el usuario actual de Firebase.
    await resolverSesion(auth.currentUser);
  }, [resolverSesion]);

  // Establece manualmente una sesión local con los datos de Apple.
  const establecerSesionLocal = useCallback((datos: DatosApple) => {
    // Convierte los datos de Apple en usuario.
    const usuario = usuarioDesdeApple(datos);

    // Guarda la cuenta activa.
    configurarCuentaActual(usuario?.uid);
    // Guarda el usuario en el estado.
    setUser(usuario);
    // Termina la carga.
    setLoading(false);
  }, []);

  // Cierra la sesión en todos los proveedores y limpia el usuario.
  const cerrarSesion = useCallback(async () => {
    // Cierra la sesión de Google.
    await cerrarSesionGoogle();
    // Borra los datos de Apple.
    await cerrarSesionApple();

    // Si hay sesión en Firebase, la cierra.
    if (auth.currentUser) {
      await signOut(auth);
    }

    // Quita la cuenta activa.
    configurarCuentaActual(null);
    // Deja el usuario vacío.
    setUser(null);
    // Termina la carga.
    setLoading(false);
  }, []);

  // Escucha los cambios de sesión de Firebase mientras la app está abierta.
  useEffect(() => {
    // Se ejecuta cada vez que Firebase detecta inicio o cierre de sesión.
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      resolverSesion(firebaseUser);
    });

    // Al desmontar el componente deja de escuchar.
    return unsubscribe;
  }, [resolverSesion]);

  return (
    // Comparte el usuario y las funciones con todos los componentes hijos.
    <AuthContext.Provider
      value={{ user, loading, recargarSesion, establecerSesionLocal, cerrarSesion }}
    >
      {/* Aquí se dibuja toda la app. */}
      {children}
    </AuthContext.Provider>
  );
}

// Hook para usar el contexto de autenticación desde cualquier pantalla.
export const useAuth = () => useContext(AuthContext);
