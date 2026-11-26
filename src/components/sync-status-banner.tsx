// Barra que avisa al usuario si está sin conexión, sincronizando o con cambios pendientes.

// Importa React.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React from 'react';
// Componentes básicos: estilos, texto y contenedor.
import { StyleSheet, Text, View } from 'react-native';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Hook que da el estado de la red.
import { useNetwork } from '../context/network-context';

// Componente que muestra la barra de estado de sincronización.
export function SyncStatusBanner() {
  // Estado de sincronización y cantidad de cambios pendientes.
  const { syncState, pendingCount } = useNetwork();

  // Si todo está sincronizado no se muestra nada.
  if (syncState === 'synced') return null;

  // Color, icono y texto según el estado actual.
  const config = {
    // Sin conexión: fondo gris, icono de nube tachada.
    offline: {
      bg: '#374151',
      icon: 'cloud-offline-outline' as const,
      text: pendingCount > 0 ? `Sin conexión · ${pendingCount} pendiente(s)` : 'Sin conexión · guardando localmente',
    },
    // Sincronizando: fondo turquesa, icono de sincronización.
    syncing: {
      bg: '#0b8fa0',
      icon: 'sync-outline' as const,
      text: `Sincronizando ${pendingCount} cambio(s)...`,
    },
    // Pendiente: fondo naranja, icono de reloj.
    pending: {
      bg: '#b45309',
      icon: 'time-outline' as const,
      text: `${pendingCount} cambio(s) pendiente(s) de sincronizar`,
    },
  // Elige la configuración que corresponde al estado actual.
  }[syncState];

  // Barra horizontal con icono y mensaje.
  return (
    // Contenedor con el color de fondo del estado.
    <View style={[styles.banner, { backgroundColor: config.bg }]}>
      {/* Icono del estado. */}
      <Ionicons name={config.icon} size={16} color="#fff" />
      {/* Texto del estado. */}
      <Text style={styles.text}>{config.text}</Text>
    </View>
  );
}

// Estilos de la barra.
const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  text: {
    color: '#fff',
    fontSize: fs(13),
    fontWeight: '600',
    flex: 1,
  },
});
