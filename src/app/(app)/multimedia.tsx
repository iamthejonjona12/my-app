// Pantalla de multimedia: muestra todas las fotos y documentos de las mascotas
// guardados en Supabase y permite subir, abrir y eliminar archivos.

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
import React, { useCallback, useEffect, useMemo, useState } from 'react';
// Campo con sugerencias mientras se escribe (estilo VS Code).
import AutocompleteInput, { type Sugerencia } from '../../components/autocomplete-input';
// Compara textos sin tildes ni mayúsculas.
import { normalizarTexto } from '../../constants/razas';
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
// Funciones de Firebase para leer datos en tiempo real.
import { ref, onValue, off } from 'firebase/database';
// Hook para navegar entre pantallas.
import { useRouter } from 'expo-router';
// Instancia de la base de datos.
import { database } from '../../firebaseConfig';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';
// Tipo y funciones para manejar archivos en Supabase.
import {
  Archivo,
  eliminarArchivo as eliminarArchivoStorage,
  formatearTamano,
  listarArchivos,
  nombreVisibleMascota,
  subirArchivo as subirArchivoStorage,
} from '../../lib/multimedia-storage';

// Datos mínimos de un paciente para mostrar su nombre.
interface Paciente {
  id: string;
  nombre: string;
}

// Componente de la pantalla de multimedia.
export default function Multimedia() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;
  // Archivos, pacientes, mascota a la que se sube el archivo y estados de carga.
  // Lista de archivos.
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  // Lista de pacientes.
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  // Nombre de mascota escrito para asociar el archivo.
  const [mascota, setMascota] = useState('');
  // true mientras se cargan los archivos por primera vez.
  const [cargando, setCargando] = useState(true);
  // true mientras se sube un archivo.
  const [subiendo, setSubiendo] = useState(false);
  // true mientras se recarga deslizando hacia abajo.
  const [actualizando, setActualizando] = useState(false);

  // Escucha los pacientes de la cuenta para mostrarlos como accesos rápidos.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/pacientes".
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
    // Se ejecuta cada vez que cambian los pacientes.
    onValue(pacientesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos:
      if (data) {
        // toma las claves,
        const lista: Paciente[] = Object.keys(data)
          // arma objetos con id y nombre
          .map((key) => ({ id: key, nombre: data[key].nombre || '' }))
          // y descarta los que no tienen nombre.
          .filter((p) => p.nombre);
        // Ordena alfabéticamente.
        lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
        // Guarda la lista en el estado.
        setPacientes(lista);
      } else {
        // Si no hay datos, la lista queda vacía.
        setPacientes([]);
      }
    });

    // Al salir de la pantalla se deja de escuchar Firebase.
    return () => {
      // Deja de escuchar los cambios.
      off(pacientesRef);
    };
  }, [cuenta]);

  // Descarga la lista de todos los archivos, ordenados del más nuevo al más antiguo.
  const cargarArchivos = useCallback(async () => {
    try {
      // Pide todos los archivos de la cuenta.
      const lista = await listarArchivos('', 0);
      // Ordena por fecha de creación, del más nuevo al más viejo.
      lista.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
      // Se eliminan duplicados por ruta; si llega vacía se conserva la lista anterior.
      setArchivos((prev) => {
        // Si la lista llegó vacía pero ya había archivos, conserva los anteriores.
        if (lista.length === 0 && prev.length > 0) return prev;
        // Mapa ruta -> archivo para quitar duplicados.
        const mapa = new Map<string, Archivo>();
        // Agrega cada archivo usando su ruta como clave.
        for (const archivo of lista) mapa.set(archivo.path, archivo);
        // Devuelve los archivos sin repetir.
        return Array.from(mapa.values());
      });
    } catch (error: any) {
      // Si falla, lo muestra en consola, avisa y vacía la lista.
      console.error('Error al listar archivos:', error);
      Alert.alert('Error', `No se pudieron cargar los archivos: ${error?.message ?? 'desconocido'}`);
      setArchivos([]);
    }
  }, []);

  // Carga inicial de los archivos al abrir la pantalla.
  useEffect(() => {
    // Marca para no actualizar el estado si se sale de la pantalla.
    let activo = true;
    const iniciar = async () => {
      // Carga los archivos.
      await cargarArchivos();
      // Termina la carga inicial.
      if (activo) setCargando(false);
    };
    // Ejecuta la carga.
    iniciar();
    return () => {
      // Al salir de la pantalla marca como inactivo.
      activo = false;
    };
  }, [cargarArchivos]);

  // Recarga la lista al deslizar hacia abajo.
  const refrescar = async () => {
    // Activa el indicador de recarga.
    setActualizando(true);
    // Vuelve a cargar los archivos.
    await cargarArchivos();
    // Quita el indicador de recarga.
    setActualizando(false);
  };

  // Sube un archivo (opcionalmente asociado a una mascota) y lo agrega a la lista.
  const subirArchivo = async (uri: string, nombreOriginal: string, mimeType: string | null) => {
    // Activa el indicador de subida.
    setSubiendo(true);
    try {
      // Sube el archivo a Supabase.
      const nuevo = await subirArchivoStorage({
        uri,
        nombreOriginal,
        mimeType,
        // Si se escribió una mascota, lo asocia a ella.
        mascota: mascota.trim() || undefined,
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
      await subirArchivo(asset.uri, nombre, mimeType);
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
      await subirArchivo(asset.uri, asset.name, asset.mimeType ?? null);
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

  // Texto escrito, normalizado (sin tildes ni mayúsculas) para filtrar.
  const filtro = normalizarTexto(mascota);
  // Archivos de la mascota escrita (todos si el campo está vacío).
  const archivosFiltrados = filtro
    ? archivos.filter((a) => normalizarTexto(a.mascota ?? '').includes(filtro))
    : archivos;

  // Separa las imágenes de los demás documentos.
  // Archivos que son imágenes.
  const imagenes = archivosFiltrados.filter((a) => a.esImagen);
  // Archivos que no son imágenes.
  const documentos = archivosFiltrados.filter((a) => !a.esImagen);

  // Sugerencias: primero las mascotas con fotos (con cuántas tienen), luego los demás pacientes.
  const sugerenciasMascota = useMemo<Sugerencia[]>(() => {
    const fotosPorMascota = new Map<string, { nombre: string; fotos: number; docs: number }>();
    for (const a of archivos) {
      const nombre = (a.mascota ?? '').trim();
      if (!nombre || nombre === 'Sin asignar') continue;
      const clave = normalizarTexto(nombre);
      const actual = fotosPorMascota.get(clave) ?? { nombre, fotos: 0, docs: 0 };
      if (a.esImagen) actual.fotos += 1;
      else actual.docs += 1;
      fotosPorMascota.set(clave, actual);
    }
    const conFotos = Array.from(fotosPorMascota.values())
      .filter((m) => m.fotos > 0)
      .sort((a, b) => b.fotos - a.fotos || a.nombre.localeCompare(b.nombre))
      .map((m) => ({
        clave: `foto-${m.nombre}`,
        etiqueta: m.nombre,
        icono: '📷',
        detalle: `${m.fotos} foto${m.fotos === 1 ? '' : 's'}${m.docs ? ` · ${m.docs} documento${m.docs === 1 ? '' : 's'}` : ''}`,
      }));
    const yaIncluidas = new Set(conFotos.map((m) => normalizarTexto(m.etiqueta)));
    // El nombre del paciente se limpia igual que la carpeta donde se guardan sus archivos.
    const claveDe = (nombre: string) => normalizarTexto(nombreVisibleMascota(nombre));
    const sinFotos = pacientes
      .filter((p) => !yaIncluidas.has(claveDe(p.nombre)))
      .map((p) => {
        const docs = fotosPorMascota.get(claveDe(p.nombre))?.docs ?? 0;
        return {
          clave: `paciente-${p.id}`,
          etiqueta: p.nombre,
          icono: '🐾',
          detalle: docs ? `Sin fotos · ${docs} documento${docs === 1 ? '' : 's'}` : 'Sin fotos aún',
        };
      });
    return [...conFotos, ...sinFotos];
  }, [archivos, pacientes]);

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
      // Ajusta el contenido cuando aparece el teclado (iOS).
      automaticallyAdjustKeyboardInsets
      // Permite tocar botones con el teclado abierto.
      keyboardShouldPersistTaps="handled"
    >
      {/* Título. */}
      <Text style={styles.title}>Multimedia</Text>
      {/* Subtítulo. */}
      <Text style={styles.subtitle}>Fotos y documentos de tus mascotas</Text>

      {/* Lista horizontal de mascotas: al tocar una se abre su galería */}
      {/* Solo se muestra si hay pacientes. */}
      {pacientes.length > 0 && (
        <>
          {/* Etiqueta. */}
          <Text style={styles.label}>Mascotas · toca para ver sus fotos</Text>
          {/* Lista que se desplaza de lado. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
            {/* Un botón por cada paciente. */}
            {pacientes.map((p) => (
              // Botón con el nombre; al tocarlo abre la galería de esa mascota.
              <TouchableOpacity
                key={p.id}
                style={styles.chip}
                onPress={() => router.push({ pathname: '/mascota', params: { nombre: p.nombre } })}
                activeOpacity={0.85}
              >
                {/* Icono de huella. */}
                <Ionicons name="paw-outline" size={14} color="#570707" />
                {/* Nombre de la mascota. */}
                <Text style={styles.chipText}>{p.nombre}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </>
      )}

      {/* Nombre de la mascota: filtra las fotos y es la mascota a la que se suben los archivos */}
      {/* Etiqueta. */}
      <Text style={styles.label}>Buscar mascota (también se usa al subir)</Text>
      {/* Campo con sugerencias: muestra primero las mascotas que tienen fotos. */}
      <AutocompleteInput
        style={styles.input}
        placeholder="Escribe el nombre de la mascota"
        placeholderTextColor="#4B5563"
        value={mascota}
        // Actualiza el nombre al escribir (y con eso el filtro).
        onChangeText={setMascota}
        sugerencias={sugerenciasMascota}
        onAceptar={(s) => setMascota(s.etiqueta)}
        mostrarAlEnfocar
        // Pone mayúscula al inicio de cada palabra.
        autoCapitalize="words"
      />
      {/* Aviso del filtro activo con botón para quitarlo. */}
      {filtro ? (
        <View style={styles.filtroRow}>
          <Text style={styles.filtroTexto} numberOfLines={1}>
            Mostrando {archivosFiltrados.length} de {archivos.length} archivos de «{mascota.trim()}»
          </Text>
          <TouchableOpacity onPress={() => setMascota('')} hitSlop={8}>
            <Text style={styles.filtroLimpiar}>Ver todo</Text>
          </TouchableOpacity>
        </View>
      ) : null}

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
          <Text style={styles.emptyText}>Cargando archivos...</Text>
        </View>
      ) : archivos.length === 0 ? (
        // Caja de lista vacía.
        <View style={styles.emptyContainer}>
          <Ionicons name="cloud-upload-outline" size={48} color="#ccc" />
          <Text style={styles.emptyText}>No hay fotos de mascotas aún</Text>
          <Text style={styles.emptyHint}>Selecciona una mascota o sube su primera foto</Text>
        </View>
      ) : filtro && archivosFiltrados.length === 0 ? (
        // Caja cuando el filtro no encuentra nada.
        <View style={styles.emptyContainer}>
          <Ionicons name="search-outline" size={44} color="#9CA3AF" />
          <Text style={styles.emptyText}>«{mascota.trim()}» no tiene fotos ni documentos</Text>
          <Text style={styles.emptyHint}>Usa los botones de arriba para subir su primera foto</Text>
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
                      {/* Vista previa de la foto (recortada para llenar el espacio). */}
                      <Image source={{ uri: archivo.url }} style={styles.image} contentFit="cover" />
                    </TouchableOpacity>

                    {/* Información de la foto. */}
                    <View style={styles.cardInfo}>
                      {/* Al tocar el nombre de la mascota se abre su galería. */}
                      <TouchableOpacity
                        onPress={() => {
                          // Solo si la foto tiene mascota asignada.
                          if (archivo.mascota !== 'Sin asignar') {
                            router.push({ pathname: '/mascota', params: { nombre: archivo.mascota } });
                          }
                        }}
                        activeOpacity={0.7}
                      >
                        {/* Nombre de la mascota. */}
                        <Text style={styles.cardMascota} numberOfLines={1}>
                          🐾 {archivo.mascota}
                        </Text>
                      </TouchableOpacity>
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
                      {/* Mascota y tamaño. */}
                      <Text style={styles.docMeta}>
                        🐾 {archivo.mascota} · {formatearTamano(archivo.size)}
                      </Text>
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
  title: {
    fontSize: fs(24),
    fontWeight: 'bold',
    color: '#5e5d62',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: fs(14),
    color: '#888',
    marginBottom: 16,
  },
  label: {
    fontSize: fs(13),
    fontWeight: '700',
    color: '#4b5563',
    marginBottom: 6,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#9CA3AF',
    borderRadius: 10,
    padding: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  filtroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  filtroTexto: { flex: 1, fontSize: fs(13), color: '#374151' },
  filtroLimpiar: { fontSize: fs(13), fontWeight: '700', color: '#570707' },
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
    fontSize: fs(13),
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
    fontSize: fs(12),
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
  cardMascota: {
    fontSize: fs(12),
    fontWeight: '700',
    color: '#570707',
  },
  cardName: {
    fontSize: fs(12),
    color: '#333',
    marginTop: 2,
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
