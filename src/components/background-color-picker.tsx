// Ventana para elegir el color de fondo de las pantallas: colores rápidos
// (rojo, verde, azul...) y un campo para escribir cualquier color en hexadecimal.

// React y el hook de estado.
import React, { useState } from 'react';
// Componentes básicos de React Native.
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Color de fondo actual y función para cambiarlo.
import { FONDO_PREDETERMINADO, esColorValido, useFondo } from '@/context/background-context';
// Colores de la marca.
import { MARCA } from '@/constants/brand';

// Colores rápidos que se ofrecen.
const COLORES: { nombre: string; color: string }[] = [
  { nombre: 'Original', color: FONDO_PREDETERMINADO },
  { nombre: 'Rojo', color: '#e53935' },
  { nombre: 'Rojo claro', color: '#ffcdd2' },
  { nombre: 'Verde', color: '#43a047' },
  { nombre: 'Verde claro', color: '#c8e6c9' },
  { nombre: 'Azul', color: '#1e88e5' },
  { nombre: 'Azul claro', color: '#bbdefb' },
  { nombre: 'Amarillo', color: '#fdd835' },
  { nombre: 'Naranja', color: '#fb8c00' },
  { nombre: 'Morado', color: '#8e24aa' },
  { nombre: 'Rosa', color: '#f48fb1' },
  { nombre: 'Turquesa', color: '#26c6da' },
  { nombre: 'Gris', color: '#9e9e9e' },
  { nombre: 'Granate', color: MARCA.granate },
  { nombre: 'Negro', color: '#121212' },
];

// Propiedades de la ventana.
interface Props {
  // Si la ventana está abierta.
  visible: boolean;
  // Cierra la ventana.
  onClose: () => void;
}

// Ventana con los colores.
export function BackgroundColorPicker({ visible, onClose }: Props) {
  // Color actual y función para cambiarlo.
  const { colorFondo, cambiarColorFondo } = useFondo();
  // Texto del campo de color personalizado.
  const [personalizado, setPersonalizado] = useState('');

  // Normaliza lo escrito: agrega "#" si falta.
  const hex = personalizado.trim().startsWith('#') ? personalizado.trim() : `#${personalizado.trim()}`;
  // Si lo escrito es un color válido.
  const hexValido = personalizado.trim().length > 0 && esColorValido(hex);

  // Aplica el color personalizado.
  const aplicarPersonalizado = () => {
    if (!hexValido) return;
    cambiarColorFondo(hex);
    setPersonalizado('');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* Fondo oscuro: al tocarlo se cierra la ventana. */}
      <Pressable style={styles.overlay} onPress={onClose}>
        {/* Tarjeta (los toques dentro no la cierran). */}
        <Pressable style={styles.card} onPress={() => {}}>
          {/* Cabecera con título y botón de cerrar. */}
          <View style={styles.header}>
            <Ionicons name="color-palette" size={22} color={MARCA.granate} />
            <Text style={styles.title}>Color de fondo</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color="#6b7280" />
            </Pressable>
          </View>

          {/* Cuadrícula de colores rápidos. */}
          <View style={styles.grid}>
            {COLORES.map(({ nombre, color }) => {
              // Si este es el color elegido.
              const activo = colorFondo.toLowerCase() === color.toLowerCase();
              return (
                <Pressable
                  key={color}
                  onPress={() => cambiarColorFondo(color)}
                  style={styles.swatchWrap}
                  accessibilityRole="button"
                  accessibilityLabel={`Fondo ${nombre}`}
                >
                  {/* Círculo de color; con borde si está elegido. */}
                  <View style={[styles.swatch, { backgroundColor: color }, activo && styles.swatchActivo]}>
                    {activo && <Ionicons name="checkmark" size={20} color={esOscuro(color) ? '#fff' : '#111'} />}
                  </View>
                  <Text style={styles.swatchNombre} numberOfLines={1}>
                    {nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Campo para escribir cualquier color. */}
          <Text style={styles.label}>Otro color (hexadecimal)</Text>
          <View style={styles.customRow}>
            {/* Muestra del color escrito. */}
            <View style={[styles.preview, { backgroundColor: hexValido ? hex : '#fff' }]} />
            <TextInput
              style={styles.input}
              value={personalizado}
              onChangeText={setPersonalizado}
              placeholder="#4caf50"
              placeholderTextColor="#9aa0a6"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={7}
              onSubmitEditing={aplicarPersonalizado}
            />
            <Pressable
              onPress={aplicarPersonalizado}
              disabled={!hexValido}
              style={[styles.aplicar, !hexValido && styles.aplicarDeshabilitado]}
            >
              <Text style={styles.aplicarTexto}>Aplicar</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Indica si un color es oscuro (para elegir el color del check).
function esOscuro(color: string) {
  // Expande #rgb a #rrggbb.
  const c = color.replace('#', '');
  const full = c.length === 3 ? c.split('').map((x) => x + x).join('') : c;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  // Luminosidad aproximada.
  return r * 0.299 + g * 0.587 + b * 0.114 < 150;
}

// Estilos de la ventana.
const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  title: {
    flex: 1,
    fontSize: 19,
    fontWeight: '800',
    color: '#1f2937',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  swatchWrap: {
    width: '20%',
    alignItems: 'center',
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatchActivo: {
    borderWidth: 3,
    borderColor: MARCA.turquesa,
  },
  swatchNombre: {
    marginTop: 4,
    fontSize: 11,
    color: '#4b5563',
  },
  label: {
    marginTop: 20,
    marginBottom: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#4b5563',
  },
  customRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  preview: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#ece6e6',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#111827',
  },
  aplicar: {
    backgroundColor: MARCA.granate,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  aplicarDeshabilitado: {
    opacity: 0.4,
  },
  aplicarTexto: {
    color: '#fff',
    fontWeight: '700',
  },
});
