// Layout de la zona privada: menú lateral (Drawer) con todas las pantallas de la app.

// Iconos de Ionicons.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import { Ionicons } from '@expo/vector-icons';
// PaperProvider: tema de react-native-paper. Appbar: barra superior.
import { PaperProvider, Appbar } from 'react-native-paper';
// Drawer: menú lateral de expo-router.
import { Drawer } from 'expo-router/drawer';
// Hooks y funciones de notificaciones.
import { useLocalNotifications, scheduleLocalNotification } from '@/hooks/useNotifications';
// Hook de la sesión.
import { useAuth } from '@/context/auth-context';
// Hook para navegar entre pantallas.
import { useRouter } from 'expo-router';
// Contenedor básico y estilos.
import { StyleSheet, View } from 'react-native';
// Imagen optimizada de Expo (imagen de fondo).
import { Image } from 'expo-image';
// Barra de estado de conexión.
import { SyncStatusBanner } from '@/components/sync-status-banner';
// Transiciones de pantalla estilo PowerPoint.
import { SlideTransition, type EfectoTransicion } from '@/components/slide-transition';
// Menú lateral con diseño propio y colores de la marca.
import { AppDrawerContent, MARCA } from '@/components/app-drawer-content';
// Color de fondo elegido por el usuario.
import { FondoProvider, OPACIDAD_VELO, useFondo } from '@/context/background-context';
// Ventana para elegir el color de fondo.
import { BackgroundColorPicker } from '@/components/background-color-picker';
// Menú radial flotante (reemplaza al menú lateral).
import { RadialMenu } from '@/components/radial-menu';
// Hook de estado.
import { useState } from 'react';

// Efecto de transición que usa cada pantalla, como en una presentación de diapositivas.
const EFECTOS: Record<string, EfectoTransicion> = {
  index: 'zoom',
  perfil: 'voltear',
  consulta: 'empujar',
  pacientes: 'cubo',
  historial: 'barrido',
  ia: 'desvanecer',
  reservas: 'cubrir',
  multimedia: 'galeria',
  mascota: 'empujar',
};

// Layout de la zona privada: da el color de fondo elegido a todas las pantallas.
export default function AppLayout() {
  return (
    <FondoProvider>
      <AppDrawer />
    </FondoProvider>
  );
}

// Componente que define el menú lateral y la barra superior.
function AppDrawer() {
  // Fondo actual de las pantallas: color, imagen, velo y desenfoque.
  const { colorFondo, imagenFondo, velo, desenfoque } = useFondo();
  // Si la ventana de colores está abierta.
  const [selectorVisible, setSelectorVisible] = useState(false);
  // Configura las notificaciones al entrar a la app.
  useLocalNotifications();
  // Obtiene la función para cerrar sesión.
  const { cerrarSesion } = useAuth();
  // Objeto para navegar entre pantallas.
  const router = useRouter();

  return (
    // Proveedor del tema de react-native-paper.
    <PaperProvider>
      {/* Menú lateral. */}
      <Drawer
        // Envuelve cada pantalla con su transición tipo diapositiva.
        // El color de fondo va detrás y queda fijo; solo el contenido hace la transición.
        screenLayout={({ route, navigation, children }) => (
          <View style={{ flex: 1, backgroundColor: colorFondo }}>
            {/* Imagen de fondo elegida por el usuario, fija detrás del contenido. */}
            {imagenFondo ? (
              <>
                <Image
                  source={{ uri: imagenFondo }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  blurRadius={desenfoque ? 14 : 0}
                  transition={250}
                />
                {/* Velo blanco para que el texto se lea bien sobre la imagen. */}
                <View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(255,255,255,${OPACIDAD_VELO[velo]})` }]}
                />
              </>
            ) : null}
            <SlideTransition efecto={EFECTOS[route.name] ?? 'desvanecer'} navigation={navigation}>
              {children}
            </SlideTransition>
          </View>
        )}
        // Contenido del menú lateral rediseñado.
        drawerContent={(props) => <AppDrawerContent {...props} />}
        screenOptions={{
          // Barra superior personalizada: menú, título, perfil y cerrar sesión.
          header: ({ route, options }) => (
            // Contenedor de la barra superior.
            <View>
              {/* Barra superior. */}
              <Appbar.Header
                style={{ backgroundColor: MARCA.granate, elevation: 6 }}
                theme={{ colors: { onSurface: '#fff', onSurfaceVariant: '#fff' } }}
              >
                {/* Título de la pantalla actual. */}
                <Appbar.Content
                  title={options.title || route.name}
                  titleStyle={{ color: '#fff', fontWeight: '700', letterSpacing: 0.3 }}
                />
                {/* Botón que abre la ventana para cambiar el color de fondo. */}
                <Appbar.Action
                  icon="palette-outline"
                  color="#fff"
                  accessibilityLabel="Cambiar fondo de pantalla"
                  onPress={() => setSelectorVisible(true)}
                />
                {/* Botón que lleva al perfil. */}
                <Appbar.Action
                  icon="account-circle-outline"
                  color="#fff"
                  onPress={() => router.push('/perfil')}
                />
                {/* Botón que cierra la sesión. */}
                <Appbar.Action
                  icon="logout"
                  color="#fff"
                  onPress={cerrarSesion}
                />
              </Appbar.Header>
              {/* Aviso del estado de conexión / sincronización */}
              <SyncStatusBanner />
            </View>
          ),
          // Colores de los elementos del menú.
          // Color del elemento seleccionado (turquesa).
          drawerActiveTintColor: MARCA.turquesa,
          // Fondo del elemento seleccionado (turquesa translúcido).
          drawerActiveBackgroundColor: 'rgba(13,217,239,0.14)',
          // Color de los demás elementos (blanco suave sobre fondo granate).
          drawerInactiveTintColor: 'rgba(255,255,255,0.8)',
          // Forma y espaciado de cada opción.
          drawerItemStyle: { borderRadius: 14, marginHorizontal: 10, marginVertical: 2 },
          drawerLabelStyle: { fontSize: fs(15), fontWeight: '600' },
          // Ancho y fondo del menú.
          drawerStyle: { backgroundColor: MARCA.granateOscuro, width: 290 },
          // El menú lateral ya no se abre deslizando: ahora se usa el menú radial.
          swipeEnabled: false,
          // Animación del menú: se desliza empujando la pantalla.
          drawerType: 'slide',
          // Oscurece la pantalla detrás del menú.
          overlayColor: 'rgba(0,0,0,0.45)',
        }}
      >
        {/* Cada Drawer.Screen es una opción del menú lateral con su título e icono */}
        {/* Opción "Inicio" (archivo index.tsx) con icono de casa. */}
        <Drawer.Screen
          name="index"
          options={{
            title: "Inicio",
            // Icono que se muestra en el menú.
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="home-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "Mi perfil" con icono de persona. */}
        <Drawer.Screen
          name="perfil"
          options={{
            title: "Mi perfil",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="person-circle-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "Consulta" con icono de documento. */}
        <Drawer.Screen
          name="consulta"
          options={{
            title: "Consulta",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="document-text-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "Pacientes" con icono de personas. */}
        <Drawer.Screen
          name="pacientes"
          options={{
            title: "Pacientes",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="people-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "Historial" con icono de reloj. */}
        <Drawer.Screen
          name="historial"
          options={{
            title: "Historial",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="time-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "IA" con icono de chat. */}
        <Drawer.Screen
          name="ia"
          options={{
            title: "IA",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="chatbubble-ellipses-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "Reservas" con icono de calendario. */}
        <Drawer.Screen
          name="reservas"
          options={{
            title: "Reservas",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="calendar-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Opción "Multimedia" con icono de imágenes. */}
        <Drawer.Screen
          name="multimedia"
          options={{
            title: "Multimedia",
            drawerIcon: ({ color, size }) => (
              <Ionicons
                name="images-outline"
                color={color as string}
                size={size}
              />
            )
          }}
        />
        {/* Pantalla de detalle de mascota: existe pero se oculta del menú */}
        <Drawer.Screen
          name="mascota"
          options={{
            title: "Mascota",
            // Oculta esta opción del menú.
            drawerItemStyle: { display: 'none' },
          }}
        />
      </Drawer>
      {/* Menú radial: botón flotante arrastrable que abre el anillo de opciones. */}
      <RadialMenu onAbrirFondo={() => setSelectorVisible(true)} onCerrarSesion={cerrarSesion} />
      {/* Ventana para elegir el color de fondo. */}
      <BackgroundColorPicker visible={selectorVisible} onClose={() => setSelectorVisible(false)} />
    </PaperProvider>
  );
}
