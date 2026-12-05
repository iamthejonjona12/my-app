// Layout raíz de la app: provee la sesión y la red, y decide qué pantallas se pueden ver.

// Stack: navegador de pantallas apiladas de expo-router.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import { Stack } from 'expo-router';
// Componentes básicos de React Native.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
// Proveedor y hook de la sesión.
import { AuthProvider, useAuth } from '../context/auth-context';
// Proveedor del estado de red.
import { NetworkProvider } from '../context/network-context';
// Transiciones de pantalla estilo PowerPoint.
import { SlideTransition, type EfectoTransicion } from '../components/slide-transition';

// Efecto tipo diapositiva de las pantallas sin sesión (el login tiene su propia animación de entrada).
const EFECTOS_AUTH: Record<string, EfectoTransicion> = {
  register: 'cubo',
  'reset-password': 'voltear',
  'phone-recovery': 'voltear',
};

// Navegador principal que protege las rutas según si hay sesión iniciada.
function RootNavigator() {
  // Lee el usuario y si todavía se está cargando la sesión.
  const { user, loading } = useAuth();

  // Mientras se comprueba la sesión se muestra una pantalla de carga.
  if (loading) {
    return (
      // Contenedor centrado.
      <View style={styles.loadingContainer}>
        {/* Círculo de carga. */}
        <ActivityIndicator size="large" color="#570707" />
        {/* Texto "Cargando...". */}
        <Text style={styles.loadingText}>Cargando...</Text>
      </View>
    );
  }

  return (
    // Navegador sin barra superior propia.
    // Animación nativa por defecto: entrada con desvanecido desde abajo.
    <Stack
      screenOptions={{ headerShown: false, animation: 'fade_from_bottom', animationDuration: 450 }}
      // Registro y recuperar contraseña entran con un efecto de diapositiva (también en web).
      screenLayout={({ route, navigation, children }) =>
        EFECTOS_AUTH[route.name] ? (
          <SlideTransition efecto={EFECTOS_AUTH[route.name]} navigation={navigation}>
            {children}
          </SlideTransition>
        ) : (
          <>{children}</>
        )
      }
    >
      {/* Pantallas visibles solo sin sesión: login, registro y recuperar contraseña */}
      <Stack.Protected guard={!user}>
        {/* Pantalla de inicio de sesión. */}
        <Stack.Screen name="login" />
        {/* Pantalla de registro. */}
        <Stack.Screen name="register" options={{ animation: 'none' }} />
        {/* Pantalla para recuperar la contraseña. */}
        <Stack.Screen name="reset-password" options={{ animation: 'none' }} />
        {/* Pantalla para recuperar la cuenta con el número de teléfono. */}
        <Stack.Screen name="phone-recovery" options={{ animation: 'none' }} />
      </Stack.Protected>
      {/* Pantallas de la app visibles solo con sesión iniciada */}
      <Stack.Protected guard={!!user}>
        {/* Grupo de pantallas privadas (carpeta (app)). */}
        <Stack.Screen name="(app)" options={{ animation: 'fade' }} />
      </Stack.Protected>
    </Stack>
  );
}

// Componente raíz: envuelve la app con los contextos de autenticación y de red.
export default function RootLayout() {
  return (
    // Da la sesión a toda la app.
    <AuthProvider>
      {/* Da el estado de red a toda la app. */}
      <NetworkProvider>
        {/* Navegador principal. */}
        <RootNavigator />
      </NetworkProvider>
    </AuthProvider>
  );
}

// Estilos de la pantalla de carga.
const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0f0f0f',
  },
  loadingText: {
    marginTop: 12,
    color: '#fff',
    fontSize: fs(16),
  },
});
