import {
  View,
  Text,
  TextInput,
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
import { ref, onValue, off } from 'firebase/database';
import { useRouter } from 'expo-router';
import { database } from '../../firebaseConfig';
import {
  Archivo,
  eliminarArchivo as eliminarArchivoStorage,
  formatearTamano,
  listarArchivos,
  subirArchivo as subirArchivoStorage,
} from '../../lib/multimedia-storage';

interface Paciente {
  id: string;
  nombre: string;
}

export default function Multimedia() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [mascota, setMascota] = useState('');
  const [cargando, setCargando] = useState(true);
  const [subiendo, setSubiendo] = useState(false);
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    const pacientesRef = ref(database, 'pacientes');
    onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: Paciente[] = Object.keys(data)
          .map((key) => ({ id: key, nombre: data[key].nombre || '' }))
          .filter((p) => p.nombre);
        lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
        setPacientes(lista);
      } else {
        setPacientes([]);
      }
    });

    return () => {
      off(pacientesRef);
    };
  }, []);

  const cargarArchivos = useCallback(async () => {
    try {
      const lista = await listarArchivos('', 0);
      lista.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      setArchivos((prev) => {
        if (lista.length === 0 && prev.length > 0) return prev;
        const mapa = new Map<string, Archivo>();
        for (const archivo of lista) mapa.set(archivo.path, archivo);
        return Array.from(mapa.values());
      });
    } catch (error: any) {
      console.error('Error al listar archivos:', error);
      Alert.alert('Error', `No se pudieron cargar los archivos: ${error?.message ?? 'desconocido'}`);
      setArchivos([]);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await cargarArchivos();
      if (activo) setCargando(false);
    };
    iniciar();
    return () => {
      activo = false;
    };
  }, [cargarArchivos]);

  const refrescar = async () => {
    setActualizando(true);
    await cargarArchivos();
    setActualizando(false);
  };

  const subirArchivo = async (uri: string, nombreOriginal: string, mimeType: string | null) => {
    setSubiendo(true);
    try {
      const nuevo = await subirArchivoStorage({
        uri,
        nombreOriginal,
        mimeType,
        mascota: mascota.trim() || undefined,
      });
      setArchivos((prev) => [nuevo, ...prev.filter((a) => a.path !== nuevo.path)]);
      Alert.alert('√?xito', 'Archivo subido correctamente.');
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
      await subirArchivo(asset.uri, nombre, mimeType);
    } catch (error: any) {
      console.error('Error al seleccionar foto:', error);
      Alert.alert('Error', 'No se pudo abrir la galer√≠a.');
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
      await subirArchivo(asset.uri, asset.name, asset.mimeType ?? null);
    } catch (error: any) {
      console.error('Error al seleccionar documento:', error);
      Alert.alert('Error', 'No se pudo abrir el selector de documentos.');
    }
  };

  const eliminarArchivo = (archivo: Archivo) => {
    Alert.alert('Eliminar archivo', `¬øDeseas eliminar "${archivo.name}"?`, [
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
      <Text style={styles.title}>Multimedia</Text>
      <Text style={styles.subtitle}>Fotos y documentos de tus mascotas</Text>

      {pacientes.length > 0 && (
        <>
          <Text style={styles.label}>Mascotas ¬∑ toca para ver sus fotos</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {pacientes.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.chip}
                onPress={() => router.push({ pathname: '/mascota', params: { nombre: p.nombre } })}
                activeOpacity={0.85}
              >
                <Ionicons name="paw-outline" size={14} color="#570707" />
                <Text style={styles.chipText}>{p.nombre}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </>
      )}

      <Text style={styles.label}>Subir a mascota (opcional)</Text>
      <TextInput
        style={styles.input}
        placeholder="Escribe el nombre de la mascota"
        value={mascota}
        onChangeText={setMascota}
        autoCapitalize="words"
      />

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
          <Text style={styles.emptyText}>Cargando archivos...</Text>
        </View>
      ) : archivos.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-upload-outline" size={48} color="#ccc" />
          <Text style={styles.emptyText}>No hay fotos de mascotas a√∫n</Text>
          <Text style={styles.emptyHint}>Selecciona una mascota o sube su primera foto</Text>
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
                      <TouchableOpacity
                        onPress={() => {
                          if (archivo.mascota !== 'Sin asignar') {
                            router.push({ pathname: '/mascota', params: { nombre: archivo.mascota } });
                          }
                        }}
                        activeOpacity={0.7}
                      >
                        <Text style={styles.cardMascota} numberOfLines={1}>
                          Yêæ {archivo.mascota}
                        </Text>
                      </TouchableOpacity>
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
                      <Text style={styles.docMeta}>
                        Yêæ {archivo.mascota} ¬∑ {formatearTamano(archivo.size)}
                      </Text>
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5e5d62',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginBottom: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#4b5563',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#fff',
    color: '#333',
  },
  chipsRow: {
    gap: 8,
    paddingVertical: 10,
    paddingRight: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  chipActivo: {
    backgroundColor: '#570707',
    borderColor: '#570707',
  },
  chipText: {
    fontSize: 13,
    color: '#5e5d62',
    fontWeight: '600',
  },
  chipTextActivo: {
    color: '#fff',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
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
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#eef2ff',
  },
  filterChipActivo: {
    backgroundColor: '#0dd9ef',
  },
  filterChipText: {
    fontSize: 12,
    color: '#4f46e5',
    fontWeight: '600',
  },
  filterChipTextActivo: {
    color: '#fff',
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
  cardMascota: {
    fontSize: 12,
    fontWeight: '700',
    color: '#570707',
  },
  cardName: {
    fontSize: 12,
    color: '#333',
    marginTop: 2,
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
