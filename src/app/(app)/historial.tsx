import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
  TextInput,
  Modal,
} from 'react-native';
import React, { type ComponentProps, useEffect, useState } from 'react';
import { Button } from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ref, onValue } from 'firebase/database';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import database from '../../firebaseConfig';
import {
  Archivo,
  carpetaDeMascota,
  formatearTamano,
  listarArchivos,
  listarArchivosDeMascota,
} from '../../lib/multimedia-storage';

type IconName = ComponentProps<typeof Ionicons>['name'];

interface PacienteData {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
}

interface ConsultaItem {
  id: string;
  nombreMascota: string;
  especie: string;
  raza: string;
  color: string;
  edad: string;
  nombreDueno: string;
  telefono: string;
  direccion: string;
  fecha: string;
  peso: string;
  motivoConsulta: string;
  diagnostico: string;
  tratamiento: string;
  timestamp?: number;
}

interface ReservaItem {
  id: string;
  mascota: string;
  dueño: string;
  fecha: string;
  hora: string;
  servicio: string;
  timestamp?: number;
}

const parseFecha = (fecha?: string) => {
  const coincidencia = (fecha ?? '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!coincidencia) return 0;
  return new Date(
    Number(coincidencia[3]),
    Number(coincidencia[2]) - 1,
    Number(coincidencia[1])
  ).getTime();
};

const formatearTimestamp = (ms: number) => {
  const fecha = new Date(ms);
  const dia = String(fecha.getDate()).padStart(2, '0');
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${fecha.getFullYear()}`;
};

const formatearFecha = (item: { fecha?: string; timestamp?: number }) => {
  const fecha = (item.fecha ?? '').trim();
  if (fecha) return fecha;
  return item.timestamp ? formatearTimestamp(item.timestamp) : 'Sin fecha';
};

const valor = (dato: unknown, respaldo = 'No registrado') => {
  if (dato === null || dato === undefined) return respaldo;
  const texto = String(dato).trim();
  return texto ? texto : respaldo;
};

const obtenerFotosDeMascota = async (nombre: string): Promise<Archivo[]> => {
  let lista = await listarArchivosDeMascota(nombre);
  if (lista.length === 0) {
    const todas = await listarArchivos('mascotas');
    const carpeta = carpetaDeMascota(nombre).toLowerCase();
    lista = todas.filter((archivo) =>
      archivo.path.toLowerCase().startsWith(`${carpeta}/`)
    );
  }
  return lista.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
};

const Detalle = ({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) => (
  <View style={styles.detalleRow}>
    <Ionicons name={icon} size={16} color="#570707" style={styles.detalleIcon} />
    <Text style={styles.detalleLabel}>{label}:</Text>
    <Text style={styles.detalleValue}>{value}</Text>
  </View>
);

export default function Historial() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ nombre?: string }>();
  const nombreParam = Array.isArray(params.nombre) ? params.nombre[0] : params.nombre;
  const nombreSeleccionado = (nombreParam ?? '').trim();

  const [pacientes, setPacientes] = useState<PacienteData[]>([]);
  const [consultas, setConsultas] = useState<ConsultaItem[]>([]);
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  const [filtroPaciente, setFiltroPaciente] = useState('');
  const [cargandoDatos, setCargandoDatos] = useState(true);
  const [cargandoFotos, setCargandoFotos] = useState(true);
  const [actualizando, setActualizando] = useState(false);
  const [errorFotos, setErrorFotos] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState<PacienteData | null>(null);
  const [fotosModal, setFotosModal] = useState<Archivo[]>([]);
  const [cargandoFotosModal, setCargandoFotosModal] = useState(false);

  useEffect(() => {
    const pacientesRef = ref(database, 'pacientes');
    const consultasRef = ref(database, 'consultas');
    const reservasRef = ref(database, 'reservas');

    const unsubPacientes = onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val() as Record<string, any> | null;
      const lista = data
        ? Object.entries(data).map(([id, item]) => ({
            id,
            nombre: item?.nombre || id,
            especie: item?.especie || '',
            raza: item?.raza || '',
            color: item?.color || '',
            edad: Number(item?.edad) || 0,
          }))
        : [];
      const unicos = lista.filter(
        (paciente, indice) =>
          lista.findIndex(
            (otro) =>
              otro.nombre.trim().toLowerCase() === paciente.nombre.trim().toLowerCase()
          ) === indice
      );
      setPacientes(unicos);
      setCargandoDatos(false);
    });

    const unsubConsultas = onValue(consultasRef, (snapshot) => {
      const data = snapshot.val() as Record<string, any> | null;
      setConsultas(
        data
          ? Object.entries(data).map(([id, item]) => ({
              id,
              nombreMascota: item?.nombreMascota || '',
              especie: item?.especie || '',
              raza: item?.raza || '',
              color: item?.color || '',
              edad: item?.edad || '',
              nombreDueno: item?.nombreDueno || '',
              telefono: item?.telefono || '',
              direccion: item?.direccion || '',
              fecha: item?.fecha || '',
              peso: item?.peso || '',
              motivoConsulta: item?.motivoConsulta || '',
              diagnostico: item?.diagnostico || '',
              tratamiento: item?.tratamiento || '',
              timestamp:
                typeof item?.timestamp === 'number' ? item.timestamp : undefined,
            }))
          : []
      );
    });

    const unsubReservas = onValue(reservasRef, (snapshot) => {
      const data = snapshot.val() as Record<string, any> | null;
      setReservas(
        data
          ? Object.entries(data).map(([id, item]) => ({
              id,
              mascota: item?.mascota || '',
              dueño: item?.['dueño'] || '',
              fecha: item?.fecha || '',
              hora: item?.hora || '',
              servicio: item?.servicio || '',
              timestamp:
                typeof item?.timestamp === 'number' ? item.timestamp : undefined,
            }))
          : []
      );
    });

    return () => {
      unsubPacientes();
      unsubConsultas();
      unsubReservas();
    };
  }, []);

  useEffect(() => {
    let activo = true;
    const iniciar = async () => {
      await Promise.resolve();
      if (!nombreSeleccionado) {
        if (activo) {
          setArchivos([]);
          setErrorFotos(false);
          setCargandoFotos(false);
        }
        return;
      }
      if (activo) setCargandoFotos(true);
      try {
        const lista = await obtenerFotosDeMascota(nombreSeleccionado);
        if (activo) {
          setArchivos(lista);
          setErrorFotos(false);
        }
      } catch (error: any) {
        console.error('Error al cargar las fotos del historial:', error);
        if (activo) {
          setArchivos([]);
          setErrorFotos(true);
        }
      } finally {
        if (activo) setCargandoFotos(false);
      }
    };
    iniciar();
    return () => {
      activo = false;
    };
  }, [nombreSeleccionado]);

  const refrescar = async () => {
    setActualizando(true);
    try {
      if (nombreSeleccionado) {
        const lista = await obtenerFotosDeMascota(nombreSeleccionado);
        setArchivos(lista);
        setErrorFotos(false);
      }
    } catch (error: any) {
      console.error('Error al actualizar las fotos del historial:', error);
      setErrorFotos(true);
    } finally {
      setActualizando(false);
    }
  };

  const abrirArchivo = async (archivo: Archivo) => {
    try {
      await Linking.openURL(archivo.url);
    } catch {
      // El archivo no se pudo abrir.
    }
  };

  const seleccionarPaciente = async (paciente: PacienteData) => {
    setPacienteSeleccionado(paciente);
    setModalVisible(true);
    setCargandoFotosModal(true);
    try {
      const lista = await obtenerFotosDeMascota(paciente.nombre);
      setFotosModal(lista);
    } catch (error: any) {
      console.error('Error al cargar fotos del modal:', error);
      setFotosModal([]);
    } finally {
      setCargandoFotosModal(false);
    }
  };

  const cambiarPaciente = () => {
    setArchivos([]);
    setErrorFotos(false);
    router.setParams({ nombre: '' });
  };

  const objetivo = nombreSeleccionado.trim().toLowerCase();
  const paciente = pacientes.find(
    (item) => item.nombre.trim().toLowerCase() === objetivo
  );

  const consultasPaciente = objetivo
    ? [...consultas]
        .filter((item) => item.nombreMascota.trim().toLowerCase() === objetivo)
        .sort(
          (a, b) =>
            (b.timestamp ?? parseFecha(b.fecha)) -
            (a.timestamp ?? parseFecha(a.fecha))
        )
    : [];

  const reservasPaciente = objetivo
    ? [...reservas]
        .filter(
          (item) =>
            item.mascota.trim().toLowerCase() === objetivo ||
            item['dueño'].trim().toLowerCase() === objetivo
        )
        .sort(
          (a, b) =>
            (parseFecha(b.fecha) || b.timestamp || 0) -
            (parseFecha(a.fecha) || a.timestamp || 0)
        )
    : [];

  const ultimaConsulta = consultasPaciente[0];
  const datosPaciente = {
    especie: paciente?.especie || ultimaConsulta?.especie || '',
    raza: paciente?.raza || ultimaConsulta?.raza || '',
    color: paciente?.color || ultimaConsulta?.color || '',
    edad: paciente?.edad || Number(ultimaConsulta?.edad) || 0,
    dueno: ultimaConsulta?.nombreDueno || '',
    telefono: ultimaConsulta?.telefono || '',
    direccion: ultimaConsulta?.direccion || '',
  };

  const imagenes = archivos.filter((archivo) => archivo.esImagen);
  const documentos = archivos.filter((archivo) => !archivo.esImagen);

  const pacientesFiltrados = pacientes.filter((item) => {
    const texto = filtroPaciente.trim().toLowerCase();
    if (!texto) return true;
    return (
      item.nombre.toLowerCase().includes(texto) ||
      item.especie.toLowerCase().includes(texto) ||
      item.raza.toLowerCase().includes(texto)
    );
  });

  const inicioDeHoy = (() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  })();

  const estadoReserva = (reserva: ReservaItem) => {
    const fecha = parseFecha(reserva.fecha);
    if (!fecha) return null;
    return fecha >= inicioDeHoy ? 'proxima' : 'pasada';
  };

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: insets.top + 70,
          paddingBottom: 80 + insets.bottom,
        },
      ]}
      refreshControl={
        <RefreshControl refreshing={actualizando} onRefresh={refrescar} />
      }
    >
      {!nombreSeleccionado ? (
        <>
          <Text style={styles.title}>Historial</Text>
          <Text style={styles.subtitle}>
            Selecciona un paciente para ver sus fotos, reservas y consultas.
          </Text>

          <TextInput
            style={styles.searchInput}
            placeholder="Buscar paciente por nombre, especie o raza..."
            placeholderTextColor="#999"
            value={filtroPaciente}
            onChangeText={setFiltroPaciente}
          />

          {cargandoDatos ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#5e5d62" />
              <Text style={styles.loadingText}>Cargando pacientes...</Text>
            </View>
          ) : pacientes.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="paw-outline" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No hay pacientes registrados</Text>
              <Text style={styles.emptyHint}>
                Crea un paciente para comenzar su historial.
              </Text>
              <Button
                mode="contained"
                icon="paw"
                onPress={() => router.push('/pacientes')}
                style={styles.primaryButton}
              >
                Ir a Pacientes
              </Button>
            </View>
          ) : pacientesFiltrados.length === 0 ? (
            <Text style={styles.emptySection}>No se encontraron pacientes.</Text>
          ) : (
            pacientesFiltrados.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.pacienteItem}
                onPress={() => seleccionarPaciente(item)}
                activeOpacity={0.85}
              >
                <View style={styles.pacienteIcon}>
                  <Ionicons name="paw" size={22} color="#fff" />
                </View>
                <View style={styles.pacienteInfo}>
                  <Text style={styles.pacienteNombre}>{item.nombre}</Text>
                  <Text style={styles.pacienteMeta}>
                    {[item.especie, item.raza].filter(Boolean).join(' · ') ||
                      'Sin especie'}
                  </Text>
                  <Text style={styles.pacienteMeta}>
                    Color: {valor(item.color, 'N/A')} · Edad: {item.edad || 'N/A'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#bbb" />
              </TouchableOpacity>
            ))
          )}
        </>
      ) : (
        <>
          <View style={styles.titleRow}>
            <View style={styles.titleText}>
              <Text style={styles.title}>Historial de {nombreSeleccionado}</Text>
              <Text style={styles.subtitle}>Fotos, reservas y consultas</Text>
            </View>
            <TouchableOpacity
              style={styles.switchButton}
              onPress={cambiarPaciente}
              activeOpacity={0.85}
            >
              <Ionicons name="swap-horizontal" size={18} color="#570707" />
              <Text style={styles.switchText}>Cambiar</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.pacienteCard}>
            <View style={styles.pacienteCardHeader}>
              <View style={styles.pacienteIconLarge}>
                <Ionicons name="paw" size={26} color="#fff" />
              </View>
              <View style={styles.pacienteCardTitle}>
                <Text style={styles.pacienteCardNombre}>{nombreSeleccionado}</Text>
                <Text style={styles.pacienteCardMeta}>
                  {[datosPaciente.especie, datosPaciente.raza]
                    .filter(Boolean)
                    .join(' · ') || 'Sin especie'}
                </Text>
              </View>
            </View>
            <Detalle
              icon="color-palette-outline"
              label="Color"
              value={valor(datosPaciente.color)}
            />
            <Detalle
              icon="calendar-outline"
              label="Edad"
              value={
                datosPaciente.edad ? `${datosPaciente.edad} años` : 'No registrada'
              }
            />
            <Detalle icon="person-outline" label="Dueño" value={valor(datosPaciente.dueno)} />
            <Detalle
              icon="call-outline"
              label="Teléfono"
              value={valor(datosPaciente.telefono)}
            />
            <Detalle
              icon="location-outline"
              label="Dirección"
              value={valor(datosPaciente.direccion)}
            />
          </View>

          <View style={styles.summaryRow}>
            <View style={styles.summaryCard}>
              <Ionicons name="clipboard-outline" size={22} color="#570707" />
              <Text style={styles.summaryNumber}>{consultasPaciente.length}</Text>
              <Text style={styles.summaryLabel}>Consultas</Text>
            </View>
            <View style={styles.summaryCard}>
              <Ionicons name="calendar-outline" size={22} color="#0dd9ef" />
              <Text style={styles.summaryNumber}>{reservasPaciente.length}</Text>
              <Text style={styles.summaryLabel}>Reservas</Text>
            </View>
            <View style={styles.summaryCard}>
              <Ionicons name="images-outline" size={22} color="#bd1849" />
              <Text style={styles.summaryNumber}>{imagenes.length}</Text>
              <Text style={styles.summaryLabel}>Fotos</Text>
            </View>
          </View>

          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Fotos ({imagenes.length})</Text>
            <Button
              mode="outlined"
              compact
              icon="images-outline"
              textColor="#570707"
              onPress={() =>
                router.push({
                  pathname: '/mascota',
                  params: { nombre: nombreSeleccionado },
                })
              }
            >
              Ver galería
            </Button>
          </View>

          {cargandoFotos ? (
            <View style={styles.inlineLoading}>
              <ActivityIndicator size="small" color="#5e5d62" />
              <Text style={styles.loadingText}>Cargando fotos...</Text>
            </View>
          ) : errorFotos ? (
            <Text style={styles.emptySection}>No se pudieron cargar las fotos.</Text>
          ) : archivos.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons name="images-outline" size={36} color="#ccc" />
              <Text style={styles.emptyCardText}>
                Este paciente aún no tiene fotos.
              </Text>
              <Button
                mode="contained"
                icon="camera"
                onPress={() =>
                  router.push({
                    pathname: '/mascota',
                    params: { nombre: nombreSeleccionado },
                  })
                }
                style={styles.primaryButton}
              >
                Agregar fotos
              </Button>
            </View>
          ) : (
            <>
              {imagenes.length > 0 && (
                <View style={styles.photoGrid}>
                  {imagenes.map((archivo) => (
                    <TouchableOpacity
                      key={archivo.path}
                      style={styles.photoCard}
                      onPress={() => abrirArchivo(archivo)}
                      activeOpacity={0.85}
                    >
                      <Image
                        source={{ uri: archivo.url }}
                        style={styles.photo}
                        contentFit="cover"
                      />
                      <Text style={styles.photoName} numberOfLines={1}>
                        {archivo.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {documentos.length > 0 && (
                <>
                  <Text style={styles.subSectionTitle}>
                    Documentos ({documentos.length})
                  </Text>
                  {documentos.map((archivo) => (
                    <TouchableOpacity
                      key={archivo.path}
                      style={styles.docRow}
                      onPress={() => abrirArchivo(archivo)}
                      activeOpacity={0.85}
                    >
                      <Ionicons
                        name="document-text-outline"
                        size={24}
                        color="#570707"
                      />
                      <View style={styles.docInfo}>
                        <Text style={styles.docName} numberOfLines={1}>
                          {archivo.name}
                        </Text>
                        <Text style={styles.docMeta}>
                          {formatearTamano(archivo.size)}
                        </Text>
                      </View>
                      <Ionicons name="open-outline" size={18} color="#0dd9ef" />
                    </TouchableOpacity>
                  ))}
                </>
              )}
            </>
          )}

          <Text style={styles.sectionTitle}>
            Reservas ({reservasPaciente.length})
          </Text>
          {reservasPaciente.length === 0 ? (
            <Text style={styles.emptySection}>
              Sin reservas registradas para este paciente.
            </Text>
          ) : (
            reservasPaciente.map((reserva) => {
              const estado = estadoReserva(reserva);
              return (
                <View key={reserva.id} style={styles.card}>
                  <View style={styles.cardHeaderRow}>
                    <View style={styles.cardIcon}>
                      <Ionicons name="calendar" size={20} color="#fff" />
                    </View>
                    <View style={styles.cardHeaderText}>
                      <Text style={styles.cardTitle}>
                        {valor(reserva.servicio, 'Reserva')}
                      </Text>
                      <Text style={styles.cardMeta}>
                        {formatearFecha(reserva)}
                        {reserva.hora ? ` · ${reserva.hora}` : ''}
                      </Text>
                    </View>
                    {estado && (
                      <View
                        style={[
                          styles.estadoBadge,
                          estado === 'proxima'
                            ? styles.estadoProxima
                            : styles.estadoPasada,
                        ]}
                      >
                        <Text
                          style={[
                            styles.estadoTexto,
                            estado === 'proxima'
                              ? styles.estadoTextoProxima
                              : styles.estadoTextoPasada,
                          ]}
                        >
                          {estado === 'proxima' ? 'Próxima' : 'Pasada'}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Detalle
                    icon="paw-outline"
                    label="Mascota"
                    value={valor(reserva.mascota)}
                  />
                  <Detalle
                    icon="person-outline"
                    label="Dueño"
                    value={valor(reserva['dueño'])}
                  />
                </View>
              );
            })
          )}

          <Text style={styles.sectionTitle}>
            Consultas ({consultasPaciente.length})
          </Text>
          {consultasPaciente.length === 0 ? (
            <Text style={styles.emptySection}>
              Sin consultas registradas para este paciente.
            </Text>
          ) : (
            consultasPaciente.map((consulta) => (
              <View key={consulta.id} style={styles.card}>
                <View style={styles.cardHeaderRow}>
                  <View style={[styles.cardIcon, styles.cardIconRed]}>
                    <Ionicons name="clipboard" size={20} color="#fff" />
                  </View>
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.cardTitle}>Consulta</Text>
                    <Text style={styles.cardMeta}>{formatearFecha(consulta)}</Text>
                  </View>
                </View>
                <Detalle
                  icon="clipboard-outline"
                  label="Motivo"
                  value={valor(consulta.motivoConsulta)}
                />
                <Detalle
                  icon="medkit-outline"
                  label="Diagnóstico"
                  value={valor(consulta.diagnostico)}
                />
                <Detalle
                  icon="flask-outline"
                  label="Tratamiento"
                  value={valor(consulta.tratamiento)}
                />
                <Detalle
                  icon="fitness-outline"
                  label="Peso"
                  value={valor(consulta.peso)}
                />
                <Detalle
                  icon="person-outline"
                  label="Dueño"
                  value={valor(consulta.nombreDueno)}
                />
                <Detalle
                  icon="call-outline"
                  label="Teléfono"
                  value={valor(consulta.telefono)}
                />
                <Detalle
                  icon="location-outline"
                  label="Dirección"
                  value={valor(consulta.direccion)}
                />
              </View>
            ))
          )}

          <Button
            mode="contained"
            icon="chatbubble-ellipses-outline"
            onPress={() => router.push('/ia')}
            style={styles.iaButton}
          >
            Entrar a la inteligencia artificial
          </Button>
        </>
      )}
    </ScrollView>

    <Modal
      visible={modalVisible}
      animationType="slide"
      transparent={false}
      onRequestClose={() => setModalVisible(false)}
    >
      <View style={styles.modalContainer}>
        <View style={styles.modalHeader}>
          <TouchableOpacity
            style={styles.modalCloseButton}
            onPress={() => setModalVisible(false)}
          >
            <Text style={styles.modalCloseText}>�o.</Text>
          </TouchableOpacity>
          <View style={styles.modalContent}>
            <View style={styles.modalAvatar}>
              <Ionicons name="paw" size={40} color="#fff" />
            </View>
            <View style={styles.modalInfo}>
              <Text style={styles.modalNombre}>{pacienteSeleccionado?.nombre || ''}</Text>
              <Text style={styles.modalEspecie}>
                {[pacienteSeleccionado?.especie, pacienteSeleccionado?.raza]
                  .filter(Boolean)
                  .join(' · ') || 'Sin especie'}
              </Text>
              <Text style={styles.modalMeta}>
                Color: {valor(pacienteSeleccionado?.color, 'N/A')} · Edad:
                {pacienteSeleccionado?.edad || 'N/A'} años
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.modalFotosContainer}>
          <Text style={styles.modalFotosTitle}>Fotos del paciente</Text>
          {cargandoFotosModal ? (
            <View style={styles.modalCentered}>
              <ActivityIndicator size="large" color="#5e5d62" />
            </View>
          ) : fotosModal.length === 0 ? (
            <View style={styles.modalEmpty}>
              <Text style={styles.modalEmptyText}>Sin fotos registradas</Text>
            </View>
          ) : (
            <View style={styles.modalPhotoGrid}>
              {fotosModal.map((archivo) => (
                <TouchableOpacity
                  key={archivo.path}
                  style={styles.modalPhotoCard}
                  onPress={() => abrirArchivo(archivo)}
                  activeOpacity={0.85}
                >
                  <Image
                    source={{ uri: archivo.url }}
                    style={styles.modalPhoto}
                    contentFit="cover"
                  />
                  <Text style={styles.modalPhotoName} numberOfLines={1}>
                    {archivo.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        <View style={styles.modalFooter}>
          <Button
            mode="contained"
            onPress={() => setModalVisible(false)}
            style={styles.modalCerrarButton}
          >
            Cerrar
          </Button>
        </View>
      </View>
    </Modal>
    </>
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
  centered: {
    alignItems: 'center',
    marginTop: 40,
    gap: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
    marginBottom: 16,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 8,
  },
  titleText: {
    flex: 1,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    elevation: 2,
  },
  switchText: {
    color: '#570707',
    fontWeight: '700',
    fontSize: 12,
  },
  searchInput: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 10,
    padding: 10,
    marginBottom: 15,
    backgroundColor: '#fff',
    color: '#111827',
  },
  loadingText: {
    fontSize: 14,
    color: '#5e5d62',
  },
  inlineLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  pacienteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 2,
  },
  pacienteIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#570707',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pacienteInfo: {
    flex: 1,
  },
  pacienteNombre: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteMeta: {
    fontSize: 13,
    color: '#5e5d62',
    marginTop: 2,
  },
  emptyState: {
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
  },
  emptySection: {
    fontSize: 14,
    color: '#999',
    marginTop: 8,
    marginBottom: 12,
  },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginTop: 8,
    marginBottom: 12,
    elevation: 1,
  },
  emptyCardText: {
    fontSize: 15,
    color: '#999',
    textAlign: 'center',
  },
  primaryButton: {
    marginTop: 8,
    backgroundColor: '#570707',
  },
  pacienteCard: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    marginTop: 8,
    marginBottom: 14,
    elevation: 2,
  },
  pacienteCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  pacienteIconLarge: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#0dd9ef',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pacienteCardTitle: {
    flex: 1,
  },
  pacienteCardNombre: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteCardMeta: {
    fontSize: 14,
    color: '#5e5d62',
    marginTop: 2,
  },
  detalleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 5,
  },
  detalleIcon: {
    marginRight: 8,
    marginTop: 1,
  },
  detalleLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#5e5d62',
    marginRight: 4,
  },
  detalleValue: {
    flex: 1,
    fontSize: 13,
    color: '#333',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  summaryCard: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    paddingVertical: 14,
    elevation: 1,
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  summaryLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#570707',
    marginTop: 16,
    marginBottom: 8,
  },
  subSectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#570707',
    marginTop: 12,
    marginBottom: 6,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  photoCard: {
    width: '47%',
    backgroundColor: '#fff',
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 2,
  },
  photo: {
    width: '100%',
    height: 120,
    backgroundColor: '#f2f2f2',
  },
  photoName: {
    fontSize: 11,
    color: '#555',
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    elevation: 1,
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
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  cardIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#0dd9ef',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardIconRed: {
    backgroundColor: '#bd1849',
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#570707',
  },
  cardMeta: {
    fontSize: 13,
    color: '#5e5d62',
    marginTop: 2,
  },
  estadoBadge: {
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  estadoProxima: {
    backgroundColor: '#e6fbfd',
  },
  estadoPasada: {
    backgroundColor: '#f2f2f2',
  },
  estadoTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  estadoTextoProxima: {
    color: '#0b8fa0',
  },
  estadoTextoPasada: {
    color: '#888',
  },
  iaButton: {
    marginTop: 20,
    marginBottom: 10,
    backgroundColor: '#570707',
    borderRadius: 10,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fff',
  },
  modalHeader: {
    padding: 16,
    paddingTop: 32,
    backgroundColor: '#570707',
  },
  modalCloseButton: {
    position: 'absolute',
    top: 8,
    right: 12,
  },
  modalCloseText: {
    fontSize: 24,
    color: '#fff',
  },
  modalContent: {
    alignItems: 'center',
  },
  modalAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#0dd9ef',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalInfo: {
    alignItems: 'center',
  },
  modalNombre: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  modalEspecie: {
    fontSize: 16,
    color: '#5e5d62',
    marginBottom: 8,
  },
  modalMeta: {
    fontSize: 14,
    color: '#888',
  },
  modalFotosContainer: {
    padding: 16,
  },
  modalFotosTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#570707',
    marginBottom: 12,
  },
  modalCentered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalEmpty: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  modalEmptyText: {
    fontSize: 16,
    color: '#999',
  },
  modalPhotoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  modalPhotoCard: {
    width: '48%',
    backgroundColor: '#f2f2f2',
    borderRadius: 10,
    overflow: 'hidden',
  },
  modalPhoto: {
    width: '100%',
    height: 140,
    backgroundColor: '#f2f2f2',
  },
  modalPhotoName: {
    fontSize: 10,
    color: '#555',
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  modalCerrarButton: {
    width: '100%',
    backgroundColor: '#0dd9ef',
  },
});
