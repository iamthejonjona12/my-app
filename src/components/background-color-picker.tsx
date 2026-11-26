// Ventana para elegir el fondo de las pantallas: una imagen propia de la galería
// (con velo y desenfoque), colores rápidos o cualquier color en hexadecimal.

// React y el hook de estado.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React, { useState } from 'react';
// Componentes básicos de React Native.
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
// Imagen optimizada de Expo (vista previa del fondo).
import { Image } from 'expo-image';
// Selector de fotos de la galería.
import * as ImagePicker from 'expo-image-picker';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Color de fondo actual y función para cambiarlo.
import { FONDO_PREDETERMINADO, OPACIDAD_VELO, esColorValido, useFondo, type Velo } from '@/context/background-context';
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
  const {
    colorFondo,
    cambiarColorFondo,
    imagenFondo,
    cambiarImagenFondo,
    quitarImagenFondo,
    velo,
    cambiarVelo,
    desenfoque,
    cambiarDesenfoque,
  } = useFondo();
  // Texto del campo de color personalizado.
  const [personalizado, setPersonalizado] = useState('');
  // true mientras se copia la imagen elegida.
  const [guardandoImagen, setGuardandoImagen] = useState(false);

  // Abre la galería, deja recortar la imagen y la pone de fondo.
  const elegirImagen = async () => {
    try {
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        Alert.alert('Permiso necesario', 'Permite el acceso a tus fotos para elegir una imagen de fondo.');
        return;
      }
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [9, 16],
        quality: 0.8,
      });
      if (resultado.canceled || !resultado.assets?.[0]?.uri) return;
      setGuardandoImagen(true);
      await cambiarImagenFondo(resultado.assets[0].uri);
    } catch (error) {
      console.error('Error al poner la imagen de fondo:', error);
      Alert.alert('Error', 'No se pudo usar esa imagen como fondo. Prueba con otra.');
    } finally {
      setGuardandoImagen(false);
    }
  };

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
            <Text style={styles.title}>Fondo de pantalla</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color="#6b7280" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {/* ===== Imagen de fondo ===== */}
          <Text style={styles.seccion}>Imagen de fondo</Text>
          {imagenFondo ? (
            <View>
              {/* Vista previa con el velo y el desenfoque elegidos. */}
              <View style={styles.vistaPrevia}>
                <Image
                  source={{ uri: imagenFondo }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  blurRadius={desenfoque ? 12 : 0}
                />
                <View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { backgroundColor: `rgba(255,255,255,${OPACIDAD_VELO[velo]})` }]}
                />
                <View style={styles.vistaPreviaTarjeta}>
                  <Text style={styles.vistaPreviaTitulo}>Así se verá</Text>
                  <Text style={styles.vistaPreviaTexto}>Tus tarjetas y textos sobre la imagen</Text>
                </View>
              </View>
              <View style={styles.botonesImagen}>
                <Pressable onPress={elegirImagen} disabled={guardandoImagen} style={[styles.botonImagen, styles.botonCambiar]}>
                  {guardandoImagen ? (
                    <ActivityIndicator size="small" color="#fff" />
                  ) : (
                    <Ionicons name="image-outline" size={16} color="#fff" />
                  )}
                  <Text style={styles.botonCambiarTxt}>Cambiar imagen</Text>
                </Pressable>
                <Pressable onPress={quitarImagenFondo} style={[styles.botonImagen, styles.botonQuitar]}>
                  <Ionicons name="trash-outline" size={16} color="#b91c1c" />
                  <Text style={styles.botonQuitarTxt}>Quitar</Text>
                </Pressable>
              </View>

              {/* Velo para que se lea el texto. */}
              <Text style={styles.subetiqueta}>Velo (legibilidad)</Text>
              <View style={styles.velos}>
                {(['ninguno', 'suave', 'medio', 'fuerte'] as Velo[]).map((v) => (
                  <Pressable key={v} onPress={() => cambiarVelo(v)} style={[styles.velo, velo === v && styles.veloActivo]}>
                    <Text style={[styles.veloTxt, velo === v && styles.veloTxtActivo]}>
                      {v === 'ninguno' ? 'Sin velo' : v.charAt(0).toUpperCase() + v.slice(1)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Desenfoque. */}
              <View style={styles.filaSwitch}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.switchTitulo}>Desenfocar imagen</Text>
                  <Text style={styles.switchTexto}>Efecto vidrio: resalta el contenido</Text>
                </View>
                <Switch
                  value={desenfoque}
                  onValueChange={cambiarDesenfoque}
                  trackColor={{ true: MARCA.turquesa, false: '#d1d5db' }}
                  thumbColor="#fff"
                />
              </View>
            </View>
          ) : (
            <Pressable onPress={elegirImagen} disabled={guardandoImagen} style={styles.subir}>
              {guardandoImagen ? (
                <ActivityIndicator color={MARCA.granate} />
              ) : (
                <View style={styles.subirIcono}>
                  <Ionicons name="images" size={22} color={MARCA.granate} />
                </View>
              )}
              <Text style={styles.subirTitulo}>Subir imagen de la galería</Text>
              <Text style={styles.subirTexto}>Tu clínica, tu mascota o un paisaje: se verá detrás de todas las pantallas</Text>
            </Pressable>
          )}

          {/* ===== Colores ===== */}
          <Text style={styles.seccion}>Color de fondo</Text>

          {/* Cuadrícula de colores rápidos. */}
          <View style={styles.grid}>
            {COLORES.map(({ nombre, color }) => {
              // Si este es el color elegido (solo cuando no hay imagen).
              const activo = !imagenFondo && colorFondo.toLowerCase() === color.toLowerCase();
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
          </ScrollView>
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
    maxHeight: '90%',
    alignSelf: 'center',
  },
  seccion: {
    fontSize: fs(12),
    fontWeight: '800',
    color: '#6b7280',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 10,
    marginTop: 4,
  },
  subir: {
    alignItems: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#e3b5bf',
    backgroundColor: '#fdf6f7',
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 16,
    marginBottom: 18,
  },
  subirIcono: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#fbe4e9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subirTitulo: { marginTop: 10, fontSize: fs(15), fontWeight: '800', color: MARCA.granate },
  subirTexto: { marginTop: 4, fontSize: fs(12), color: '#6b7280', textAlign: 'center' },
  vistaPrevia: {
    height: 150,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#e5e7eb',
  },
  vistaPreviaTarjeta: {
    backgroundColor: '#fff',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
    boxShadow: '0px 6px 16px rgba(0,0,0,0.15)',
  },
  vistaPreviaTitulo: { fontSize: fs(14), fontWeight: '800', color: '#111827' },
  vistaPreviaTexto: { fontSize: fs(11), color: '#6b7280', marginTop: 2 },
  botonesImagen: { flexDirection: 'row', gap: 10, marginTop: 10 },
  botonImagen: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  botonCambiar: { flex: 1, backgroundColor: MARCA.granate },
  botonCambiarTxt: { color: '#fff', fontWeight: '700', fontSize: fs(13) },
  botonQuitar: { paddingHorizontal: 16, backgroundColor: '#fee2e2' },
  botonQuitarTxt: { color: '#b91c1c', fontWeight: '700', fontSize: fs(13) },
  subetiqueta: { marginTop: 14, marginBottom: 8, fontSize: fs(13), fontWeight: '700', color: '#4b5563' },
  velos: { flexDirection: 'row', gap: 6 },
  velo: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#f3f4f6',
    borderWidth: 1,
    borderColor: '#f3f4f6',
  },
  veloActivo: { backgroundColor: '#fdf2f4', borderColor: MARCA.rosa },
  veloTxt: { fontSize: fs(12), fontWeight: '600', color: '#4b5563' },
  veloTxtActivo: { color: MARCA.rosa, fontWeight: '800' },
  filaSwitch: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, marginBottom: 18 },
  switchTitulo: { fontSize: fs(14), fontWeight: '700', color: '#1f2937' },
  switchTexto: { fontSize: fs(12), color: '#6b7280', marginTop: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  title: {
    flex: 1,
    fontSize: fs(19),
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
    fontSize: fs(11),
    color: '#4b5563',
  },
  label: {
    marginTop: 20,
    marginBottom: 8,
    fontSize: fs(13),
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
    fontSize: fs(15),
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
