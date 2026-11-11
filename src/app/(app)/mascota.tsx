import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Linking,
} from 'react-native';
import React, { useCallback, useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import {
  Archivo,
  eliminarArchivo as eliminarArchivoStorage,
  formatearTamano,
  listarArchivosDeMascota,
  subirArchivo as subirArchivoStorage,
} from '../../lib/multimedia-storage';

export default function Mascota() {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ nombre?: string }>();
  const nombreParam = Array.isArray(params.nombre) ? params.nombre[0] : params.nombre;
  const nombreMascota = (nombreParam ?? 'Mascota').toString();

  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [subiendo, setSubiendo] = useState(false);
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: `Fotos de ${nombreMascota}` });
  }, [navigation, nombreMascota]);

  const cargar = useCallback(async () => {
    try {
      const lista = await listarArchivosDeMascota(nombreMascota);
      lista.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      setArchivos((prev) => (lista.length === 0 && prev.length > 0 ? prev : lista));
    } catch (error: any) {
      console.error('Error al listar archivos de la mascota:', error);
      Alert.alert('Error', `No se pudieron cargar las fotos: ${error?.message ?? 'desconocido'}`);
    }
  }, [nombreMascota]);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await cargar();
      if (activo) setCargando(false);
    };
    iniciar();
    return () => {
      activo = false;
    };
  }, [cargar]);

  const refrescar = async () => {
    setActualizando(true);
    await cargar();
    setActualizando(false);
  };

  const subir = async (uri: string, nombreOriginal: string, mimeType: string | null) => {
    setSubiendo(true);
    try {
      const nuevo = await subirArchivoStorage({
        uri,
        nombreOriginal,
        mimeType,
        mascota: nombreMascota,
      });
      setArchivos((prev) => [nuevo, ...prev.filter((a) => a.path !== nuevo.path)]);
      Alert.alert('Éxito', 'Archivo subido correctamente.');
    } catch (error: any) {
      console.error('Error al subir archivo:', error);
      Alert.alert('Error', `No se pudo subir el archivo: ${error?.message ?? 'desconocido'}`);
    } finally {
      setSubiendo(false);
    }
  };

  const subirFoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.85,
      });

      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const nombre = asset.fileName ?? `foto-${Date.now()}.jpg`;
      const mimeType = asset.mimeType ?? 'image/jpeg';
      await subir(asset.uri, nombre, mimeType);
    } catch (error: any) {
      console.error('Error al seleccionar foto:', error);
      Alert.alert('Error', 'No se pudo abrir la galería.');
    }
  };

  const subirDocumento = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      await subir(asset.uri, asset.name, asset.mimeType ?? null);
    } catch (error: any) {
      console.error('Error al seleccionar documento:', error);
      Alert.alert('Error', 'No se pudo abrir el selector de documentos.');
    }
  };

  const eliminarArchivo = (archivo: Archivo) => {
    Alert.alert('Eliminar archivo', `¿Deseas eliminar "${archivo.name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            await eliminarArchivoStorage(archivo.path);
            setArchivos((prev) => prev.filter((a) => a.path !== archivo.path));
          } catch (error: any) {
            console.error('Error al eliminar archivo:', error);
            Alert.alert('Error', `No se pudo eliminar el archivo: ${error?.message ?? 'desconocido'}`);
          }
        },
      },
    ]);
  };

  const abrirArchivo = async (archivo: Archivo) => {
    try {
      await Linking.openURL(archivo.url);
    } catch {
      Alert.alert('Error', 'No se pudo abrir el archivo.');
    }
  };

  const imagenes = archivos.filter((a) => a.esImagen);
  const documentos = archivos.filter((a) => !a.esImagen);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
      }]}
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={refrescar} />}
    >
      <View style={styles.headerRow}>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={22} color="#570707" />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.title}>Fotos de {nombreMascota}</Text>
          <Text style={styles.subtitle}>Galería de la mascota</Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={[styles.actionButton, subiendo && styles.actionButtonDisabled]}
          onPress={subirFoto}
          disabled={subiendo}
          activeOpacity={0.85}
        >
          <Ionicons name="image-outline" size={20} color="#fff" />
          <Text style={styles.actionText}>Subir foto</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionButton, styles.actionButtonSecondary, subiendo && styles.actionButtonDisabled]}
          onPress={subirDocumento}
          disabled={subiendo}
          activeOpacity={0.85}
        >
          <Ionicons name="document-attach-outline" size={20} color="#fff" />
          <Text style={styles.actionText}>Subir documento</Text>
        </TouchableOpacity>
      </View>

      {subiendo && (
        <View style={styles.uploadingRow}>
          <ActivityIndicator size="small" color="#0dd9ef" />
          <Text style={styles.uploadingText}>Subiendo archivo...</Text>
        </View>
      )}

      {cargando ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#5e5d62" />
          <Text style={styles.emptyText}>Cargando fotos...</Text>
        </View>
      ) : archivos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="paw-outline" size={48} color="#ccc" />
          <Text style={styles.emptyText}>No hay fotos de {nombreMascota} aún</Text>
          <Text style={styles.emptyHint}>Sube la primera foto de esta mascota</Text>
        </View>
      ) : (
        <>
          {imagenes.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Fotos ({imagenes.length})</Text>
              <View style={styles.grid}>
                {imagenes.map((archivo) => (
                  <View key={archivo.path} style={styles.card}>
                    <TouchableOpacity
                      style={styles.preview}
                      onPress={() => abrirArchivo(archivo)}
                      activeOpacity={0.85}
                    >
                      <Image source={{ uri: archivo.url }} style={styles.image} contentFit="cover" />
                    </TouchableOpacity>

                    <View style={styles.cardInfo}>
                      <Text style={styles.cardName} numberOfLines={1}>{archivo.name}</Text>
                      <Text style={styles.cardMeta}>{formatearTamano(archivo.size)}</Text>
                    </View>

                    <View style={styles.cardActions}>
                      <TouchableOpacity
                        style={styles.iconButton}
                        onPress={() => abrirArchivo(archivo)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="open-outline" size={18} color="#0dd9ef" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.iconButton}
                        onPress={() => eliminarArchivo(archivo)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash-outline" size={18} color="#ff4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
            </>
          )}

          {documentos.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>Documentos ({documentos.length})</Text>
              {documentos.map((archivo) => (
                <View key={archivo.path} style={styles.docRow}>
                  <TouchableOpacity
                    style={styles.docContent}
                    onPress={() => abrirArchivo(archivo)}
                    activeOpacity={0.85}
                  >
                    <Ionicons name="document-text-outline" size={26} color="#570707" />
                    <View style={styles.docInfo}>
                      <Text style={styles.docName} numberOfLines={1}>{archivo.name}</Text>
                      <Text style={styles.docMeta}>{formatearTamano(archivo.size)}</Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.iconButton}
                    onPress={() => eliminarArchivo(archivo)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="trash-outline" size={18} color="#ff4444" />
                  </TouchableOpacity>
                </View>
              ))}
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  content: {
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0dd9ef',
    paddingVertical: 12,
    borderRadius: 10,
  },
  actionButtonSecondary: {
    backgroundColor: '#570707',
  },
  actionButtonDisabled: {
    opacity: 0.6,
  },
  actionText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  uploadingText: {
    color: '#5e5d62',
    fontSize: 14,
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 50,
    gap: 8,
  },
  emptyText: {
    fontSize: 18,
    color: '#999',
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: 14,
    color: '#bbb',
    textAlign: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#570707',
    marginTop: 14,
    marginBottom: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  preview: {
    width: '100%',
    height: 120,
    backgroundColor: '#f2f2f2',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  cardInfo: {
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  cardName: {
    fontSize: 12,
    color: '#333',
  },
  cardMeta: {
    fontSize: 11,
    color: '#999',
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 4,
    padding: 6,
  },
  iconButton: {
    padding: 6,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    elevation: 1,
  },
  docContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  docInfo: {
    flex: 1,
  },
  docName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#333',
  },
  docMeta: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
});
