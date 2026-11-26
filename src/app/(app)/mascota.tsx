// Pantalla de una mascota: muestra sus fotos y documentos guardados en Supabase
// y permite subir nuevos archivos, abrirlos o eliminarlos.

// Componentes de React Native que usa la pantalla.
// Tamaño de letra y ancho máximo adaptados a la pantalla.
import { fs, anchoContenido } from '@/constants/responsive';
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
// Importa React y los hooks para memorizar funciones, efectos y estado.
import React, { useCallback, useEffect, useState } from 'react';
// Hook que da los márgenes seguros de la pantalla.
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Componente de imagen optimizado de Expo.
import { Image } from 'expo-image';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Selector de fotos de la galería.
import * as ImagePicker from 'expo-image-picker';
// Selector de documentos.
import * as DocumentPicker from 'expo-document-picker';
// Hooks para leer parámetros de la URL, cambiar la barra superior y navegar.
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
// Tipo y funciones para manejar archivos en Supabase.
import {
  Archivo,
  eliminarArchivo as eliminarArchivoStorage,
  formatearTamano,
  listarArchivosDeMascota,
  subirArchivo as subirArchivoStorage,
} from '../../lib/multimedia-storage';

// Componente de la pantalla de la mascota.
export default function Mascota() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Objeto de navegación (para cambiar el título).
  const navigation = useNavigation();
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Nombre de la mascota recibido por parámetro en la URL (?nombre=...).
  // Lee los parámetros de la URL.
  const params = useLocalSearchParams<{ nombre?: string }>();
  // Si el parámetro llega como lista, toma el primero.
  const nombreParam = Array.isArray(params.nombre) ? params.nombre[0] : params.nombre;
  // Si no hay nombre, usa "Mascota".
  const nombreMascota = (nombreParam ?? 'Mascota').toString();

  // Archivos de la mascota y estados de carga, subida y actualización.
  // Lista de archivos.
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  // true mientras se cargan los archivos por primera vez.
  const [cargando, setCargando] = useState(true);
  // true mientras se sube un archivo.
  const [subiendo, setSubiendo] = useState(false);
  // true mientras se recarga deslizando hacia abajo.
  const [actualizando, setActualizando] = useState(false);

  // Cambia el título de la barra superior con el nombre de la mascota.
  useEffect(() => {
    // Cambia el título de la barra superior.
    navigation.setOptions({ title: `Fotos de ${nombreMascota}` });
  }, [navigation, nombreMascota]);

  // Descarga la lista de archivos de la mascota, del más nuevo al más antiguo.
  const cargar = useCallback(async () => {
    try {
      // Pide los archivos de esta mascota.
      const lista = await listarArchivosDeMascota(nombreMascota);
      // Ordena por fecha de creación, del más nuevo al más viejo.
      lista.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      // Si la nueva lista llega vacía se conserva la anterior (evita "parpadeos").
      // Guarda la lista nueva (o la anterior si la nueva llegó vacía).
      setArchivos((prev) => (lista.length === 0 && prev.length > 0 ? prev : lista));
    } catch (error: any) {
      // Si falla, lo muestra en consola y avisa.
      console.error('Error al listar archivos de la mascota:', error);
      Alert.alert('Error', `No se pudieron cargar las fotos: ${error?.message ?? 'desconocido'}`);
    }
  }, [nombreMascota]);

  // Carga inicial de los archivos al abrir la pantalla.
  useEffect(() => {
    // Marca para no actualizar el estado si se sale de la pantalla.
    let activo = true;
    const iniciar = async () => {
      // Carga los archivos.
      await cargar();
      // Termina la carga inicial.
      if (activo) setCargando(false);
    };
    // Ejecuta la carga.
    iniciar();
    return () => {
      // Al salir de la pantalla marca como inactivo.
      activo = false;
    };
  }, [cargar]);

  // Recarga la lista al deslizar hacia abajo.
  const refrescar = async () => {
    // Activa el indicador de recarga.
    setActualizando(true);
    // Vuelve a cargar los archivos.
    await cargar();
    // Quita el indicador de recarga.
    setActualizando(false);
  };

  // Sube un archivo a la carpeta de la mascota y lo agrega al inicio de la lista.
  const subir = async (uri: string, nombreOriginal: string, mimeType: string | null) => {
    // Activa el indicador de subida.
    setSubiendo(true);
    try {
      // Sube el archivo a Supabase en la carpeta de esta mascota.
      const nuevo = await subirArchivoStorage({
        uri,
        nombreOriginal,
        mimeType,
        mascota: nombreMascota,
      });
      // Pone el archivo nuevo al inicio de la lista (sin duplicarlo).
      setArchivos((prev) => [nuevo, ...prev.filter((a) => a.path !== nuevo.path)]);
      // Avisa que se subió.
      Alert.alert('Éxito', 'Archivo subido correctamente.');
    } catch (error: any) {
      // Si falla, lo muestra en consola y avisa.
      console.error('Error al subir archivo:', error);
      Alert.alert('Error', `No se pudo subir el archivo: ${error?.message ?? 'desconocido'}`);
    } finally {
      // Al terminar, quita el indicador de subida.
      setSubiendo(false);
    }
  };

  // Abre la galería para elegir una foto y la sube.
  const subirFoto = async () => {
    try {
      // Abre la galería del teléfono.
      const result = await ImagePicker.launchImageLibraryAsync({
        // Solo permite elegir imágenes.
        mediaTypes: ['images'],
        // Calidad de la imagen (85%).
        quality: 0.85,
      });

      // Si el usuario canceló o no eligió nada, no sigue.
      if (result.canceled || !result.assets[0]) return;

      // Toma la imagen elegida.
      const asset = result.assets[0];
      // Usa su nombre o crea uno con la fecha.
      const nombre = asset.fileName ?? `foto-${Date.now()}.jpg`;
      // Usa su tipo o "image/jpeg" por defecto.
      const mimeType = asset.mimeType ?? 'image/jpeg';
      // Sube la imagen.
      await subir(asset.uri, nombre, mimeType);
    } catch (error: any) {
      // Si falla, lo muestra en consola y avisa.
      console.error('Error al seleccionar foto:', error);
      Alert.alert('Error', 'No se pudo abrir la galería.');
    }
  };

  // Abre el selector de documentos para elegir un archivo y lo sube.
  const subirDocumento = async () => {
    try {
      // Abre el selector de documentos.
      const result = await DocumentPicker.getDocumentAsync({
        // Permite cualquier tipo de archivo.
        type: '*/*',
        // Copia el archivo a la caché para poder leerlo.
        copyToCacheDirectory: true,
        // Solo un archivo a la vez.
        multiple: false,
      });

      // Si el usuario canceló o no eligió nada, no sigue.
      if (result.canceled || !result.assets[0]) return;

      // Toma el archivo elegido.
      const asset = result.assets[0];
      // Sube el archivo.
      await subir(asset.uri, asset.name, asset.mimeType ?? null);
    } catch (error: any) {
      // Si falla, lo muestra en consola y avisa.
      console.error('Error al seleccionar documento:', error);
      Alert.alert('Error', 'No se pudo abrir el selector de documentos.');
    }
  };

  // Pide confirmación y elimina el archivo.
  const eliminarArchivo = (archivo: Archivo) => {
    // Muestra una alerta de confirmación.
    Alert.alert('Eliminar archivo', `¿Deseas eliminar "${archivo.name}"?`, [
      // Botón "Cancelar": no hace nada.
      { text: 'Cancelar', style: 'cancel' },
      // Botón "Eliminar" en rojo:
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          try {
            // borra el archivo de Supabase
            await eliminarArchivoStorage(archivo.path);
            // y lo quita de la lista en pantalla.
            setArchivos((prev) => prev.filter((a) => a.path !== archivo.path));
          } catch (error: any) {
            // Si falla, lo muestra en consola y avisa.
            console.error('Error al eliminar archivo:', error);
            Alert.alert('Error', `No se pudo eliminar el archivo: ${error?.message ?? 'desconocido'}`);
          }
        },
      },
    ]);
  };

  // Abre el archivo en el navegador o en la app correspondiente.
  const abrirArchivo = async (archivo: Archivo) => {
    try {
      // Abre la URL del archivo.
      await Linking.openURL(archivo.url);
    } catch {
      // Si no se puede abrir, avisa.
      Alert.alert('Error', 'No se pudo abrir el archivo.');
    }
  };

  // Separa las imágenes de los demás documentos.
  // Archivos que son imágenes.
  const imagenes = archivos.filter((a) => a.esImagen);
  // Archivos que no son imágenes.
  const documentos = archivos.filter((a) => !a.esImagen);

  // Interfaz de la pantalla.
  return (
    // Contenido desplazable.
    <ScrollView
      style={styles.container}
      // Márgenes según la pantalla.
      contentContainerStyle={[anchoContenido, styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
      }]}
      // Permite recargar deslizando hacia abajo.
      refreshControl={<RefreshControl refreshing={actualizando} onRefresh={refrescar} />}
    >
      {/* Encabezado con botón para volver y el nombre de la mascota */}
      {/* Fila del encabezado. */}
      <View style={styles.headerRow}>
        {/* Botón con flecha para volver. */}
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()} activeOpacity={0.8}>
          {/* Icono de flecha. */}
          <Ionicons name="arrow-back" size={22} color="#570707" />
        </TouchableOpacity>
        {/* Textos del encabezado. */}
        <View style={styles.headerText}>
          {/* Título con el nombre de la mascota. */}
          <Text style={styles.title}>Fotos de {nombreMascota}</Text>
          {/* Subtítulo. */}
          <Text style={styles.subtitle}>Galería de la mascota</Text>
        </View>
      </View>

      {/* Botones para subir foto o documento */}
      {/* Fila con los dos botones. */}
      <View style={styles.actionsRow}>
        {/* Botón "Subir foto"; se desactiva mientras se sube algo. */}
        <TouchableOpacity
          style={[styles.actionButton, subiendo && styles.actionButtonDisabled]}
          onPress={subirFoto}
          disabled={subiendo}
          activeOpacity={0.85}
        >
          {/* Icono de imagen. */}
          <Ionicons name="image-outline" size={20} color="#fff" />
          {/* Texto del botón. */}
          <Text style={styles.actionText}>Subir foto</Text>
        </TouchableOpacity>

        {/* Botón "Subir documento"; se desactiva mientras se sube algo. */}
        <TouchableOpacity
          style={[styles.actionButton, styles.actionButtonSecondary, subiendo && styles.actionButtonDisabled]}
          onPress={subirDocumento}
          disabled={subiendo}
          activeOpacity={0.85}
        >
          {/* Icono de documento. */}
          <Ionicons name="document-attach-outline" size={20} color="#fff" />
          {/* Texto del botón. */}
          <Text style={styles.actionText}>Subir documento</Text>
        </TouchableOpacity>
      </View>

      {/* Indicador mientras se sube un archivo */}
      {/* Solo se muestra mientras se sube. */}
      {subiendo && (
        // Fila con el indicador.
        <View style={styles.uploadingRow}>
          {/* Círculo de carga pequeño. */}
          <ActivityIndicator size="small" color="#0dd9ef" />
          {/* Texto. */}
          <Text style={styles.uploadingText}>Subiendo archivo...</Text>
        </View>
      )}

      {/* Contenido: cargando, vacío o la lista de archivos */}
      {/* Si está cargando muestra el indicador; si no hay archivos, un aviso; si hay, la lista. */}
      {cargando ? (
        // Caja de carga.
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color="#5e5d62" />
          <Text style={styles.emptyText}>Cargando fotos...</Text>
        </View>
      ) : archivos.length === 0 ? (
        // Caja de lista vacía.
        <View style={styles.emptyContainer}>
          <Ionicons name="paw-outline" size={48} color="#ccc" />
          <Text style={styles.emptyText}>No hay fotos de {nombreMascota} aún</Text>
          <Text style={styles.emptyHint}>Sube la primera foto de esta mascota</Text>
        </View>
      ) : (
        <>
          {/* Cuadrícula de fotos */}
          {/* Solo si hay imágenes. */}
          {imagenes.length > 0 && (
            <>
              {/* Título con la cantidad de fotos. */}
              <Text style={styles.sectionTitle}>Fotos ({imagenes.length})</Text>
              {/* Cuadrícula de fotos. */}
              <View style={styles.grid}>
                {/* Una tarjeta por cada imagen. */}
                {imagenes.map((archivo) => (
                  // Tarjeta de la foto.
                  <View key={archivo.path} style={styles.card}>
                    {/* Al tocar la foto se abre. */}
                    <TouchableOpacity
                      style={styles.preview}
                      onPress={() => abrirArchivo(archivo)}
                      activeOpacity={0.85}
                    >
                      {/* Vista previa de la foto. */}
                      <Image source={{ uri: archivo.url }} style={styles.image} contentFit="cover" />
                    </TouchableOpacity>

                    {/* Información de la foto. */}
                    <View style={styles.cardInfo}>
                      {/* Nombre del archivo. */}
                      <Text style={styles.cardName} numberOfLines={1}>{archivo.name}</Text>
                      {/* Tamaño del archivo. */}
                      <Text style={styles.cardMeta}>{formatearTamano(archivo.size)}</Text>
                    </View>

                    {/* Botones de la tarjeta. */}
                    <View style={styles.cardActions}>
                      {/* Botón para abrir el archivo. */}
                      <TouchableOpacity
                        style={styles.iconButton}
                        onPress={() => abrirArchivo(archivo)}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="open-outline" size={18} color="#0dd9ef" />
                      </TouchableOpacity>
                      {/* Botón para eliminar el archivo. */}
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

          {/* Lista de documentos */}
          {/* Solo si hay documentos. */}
          {documentos.length > 0 && (
            <>
              {/* Título con la cantidad de documentos. */}
              <Text style={styles.sectionTitle}>Documentos ({documentos.length})</Text>
              {/* Una fila por cada documento. */}
              {documentos.map((archivo) => (
                // Fila del documento.
                <View key={archivo.path} style={styles.docRow}>
                  {/* Al tocarlo se abre el documento. */}
                  <TouchableOpacity
                    style={styles.docContent}
                    onPress={() => abrirArchivo(archivo)}
                    activeOpacity={0.85}
                  >
                    {/* Icono de documento. */}
                    <Ionicons name="document-text-outline" size={26} color="#570707" />
                    {/* Información del documento. */}
                    <View style={styles.docInfo}>
                      {/* Nombre del archivo. */}
                      <Text style={styles.docName} numberOfLines={1}>{archivo.name}</Text>
                      {/* Tamaño del archivo. */}
                      <Text style={styles.docMeta}>{formatearTamano(archivo.size)}</Text>
                    </View>
                  </TouchableOpacity>
                  {/* Botón para eliminar el documento. */}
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

// Estilos de la pantalla.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Transparente: el color de fondo lo pone el layout (botón de paleta).
    backgroundColor: 'transparent',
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
    fontSize: fs(24),
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  subtitle: {
    fontSize: fs(14),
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
    paddingHorizontal: 8,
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
    fontSize: fs(14),
    flexShrink: 1,
    textAlign: 'center',
  },
  uploadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  uploadingText: {
    color: '#5e5d62',
    fontSize: fs(14),
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 50,
    gap: 8,
  },
  emptyText: {
    fontSize: fs(18),
    color: '#999',
    textAlign: 'center',
  },
  emptyHint: {
    fontSize: fs(14),
    color: '#bbb',
    textAlign: 'center',
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: fs(17),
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
    fontSize: fs(12),
    color: '#333',
  },
  cardMeta: {
    fontSize: fs(11),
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
    fontSize: fs(14),
    fontWeight: '600',
    color: '#333',
  },
  docMeta: {
    fontSize: fs(12),
    color: '#999',
    marginTop: 2,
  },
});
