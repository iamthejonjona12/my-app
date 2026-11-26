// Contenido personalizado del menú lateral: cabecera con la marca y el usuario,
// lista de pantallas y botón para cerrar sesión.

// React.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React from 'react';
// Componentes básicos de React Native.
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Piezas del menú lateral de expo-router.
import {
  DrawerContentScrollView,
  DrawerItemList,
  type DrawerContentComponentProps,
} from 'expo-router/drawer';
// Márgenes seguros (notch y barra inferior).
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Hook de la sesión.
import { useAuth } from '@/context/auth-context';

// Colores de la marca (se reexportan para el layout).
import { MARCA } from '@/constants/brand';
export { MARCA };

// Menú lateral con diseño propio.
export function AppDrawerContent(props: DrawerContentComponentProps) {
  // Usuario actual y función para cerrar sesión.
  const { user, cerrarSesion } = useAuth();
  // Márgenes seguros.
  const insets = useSafeAreaInsets();
  // Nombre a mostrar: nombre visible o la parte del correo antes de la @.
  const nombre = user?.displayName || user?.email?.split('@')[0] || 'Veterinario';
  // Inicial para el avatar cuando no hay foto.
  const inicial = nombre.charAt(0).toUpperCase();

  return (
    // Fondo general del menú.
    <View style={styles.fondo}>
      {/* Cabecera con la marca y los datos del usuario. */}
      <View style={[styles.cabecera, { paddingTop: insets.top + 20 }]}>
        {/* Círculos decorativos de fondo. */}
        <View style={[styles.burbuja, styles.burbujaGrande]} />
        <View style={[styles.burbuja, styles.burbujaChica]} />
        {/* Marca de la app. */}
        <View style={styles.marcaFila}>
          <View style={styles.marcaIcono}>
            <Ionicons name="paw" size={18} color={MARCA.granate} />
          </View>
          <Text style={styles.marcaTexto}>FichaVet</Text>
        </View>
        {/* Avatar: foto del usuario o su inicial. */}
        {user?.fotoUrl ? (
          <Image source={{ uri: user.fotoUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarInicial]}>
            <Text style={styles.avatarTexto}>{inicial}</Text>
          </View>
        )}
        {/* Nombre y correo. */}
        <Text style={styles.nombre} numberOfLines={1}>
          {nombre}
        </Text>
        {user?.email ? (
          <Text style={styles.correo} numberOfLines={1}>
            {user.email}
          </Text>
        ) : null}
      </View>

      {/* Lista de pantallas del menú. */}
      <DrawerContentScrollView
        {...props}
        contentContainerStyle={styles.lista}
        // La cabecera ya maneja el margen superior.
        style={styles.listaScroll}
      >
        <DrawerItemList {...props} />
      </DrawerContentScrollView>

      {/* Pie con el botón de cerrar sesión. */}
      <View style={[styles.pie, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          onPress={cerrarSesion}
          style={({ pressed }) => [styles.botonSalir, pressed && styles.botonSalirPresionado]}
        >
          <Ionicons name="log-out-outline" size={20} color="#fff" />
          <Text style={styles.botonSalirTexto}>Cerrar sesión</Text>
        </Pressable>
      </View>
    </View>
  );
}

// Estilos del menú.
const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: MARCA.granateOscuro,
  },
  cabecera: {
    backgroundColor: MARCA.granate,
    paddingHorizontal: 20,
    paddingBottom: 22,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  burbuja: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: MARCA.rosa,
  },
  burbujaGrande: {
    width: 180,
    height: 180,
    top: -60,
    right: -60,
    opacity: 0.35,
  },
  burbujaChica: {
    width: 90,
    height: 90,
    bottom: -30,
    right: 50,
    opacity: 0.2,
  },
  marcaFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 18,
  },
  marcaIcono: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcaTexto: {
    color: '#fff',
    fontSize: fs(20),
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: MARCA.turquesa,
    marginBottom: 10,
  },
  avatarInicial: {
    backgroundColor: MARCA.rosa,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarTexto: {
    color: '#fff',
    fontSize: fs(26),
    fontWeight: '800',
  },
  nombre: {
    color: '#fff',
    fontSize: fs(17),
    fontWeight: '700',
  },
  correo: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: fs(13),
    marginTop: 2,
  },
  listaScroll: {
    flex: 1,
  },
  lista: {
    paddingTop: 12,
  },
  pie: {
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  botonSalir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MARCA.rosa,
    paddingVertical: 12,
    borderRadius: 14,
  },
  botonSalirPresionado: {
    opacity: 0.8,
    transform: [{ scale: 0.98 }],
  },
  botonSalirTexto: {
    color: '#fff',
    fontSize: fs(15),
    fontWeight: '700',
  },
});
