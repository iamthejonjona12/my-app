// Pantalla de historial: primero muestra la lista de pacientes y, al elegir uno,
// su ficha completa con fotos, documentos, reservas y consultas.

// Componentes de React Native que usa la pantalla.
// Tamaño de letra y ancho máximo adaptados a la pantalla.
import { fs, anchoContenido } from '@/constants/responsive';
import {
  ActivityIndicator,
  Linking,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
// Importa React, el tipo ComponentProps y los hooks de efecto y estado.
import { type ComponentProps, useCallback, useEffect, useState } from 'react';
// Botón de react-native-paper.
import { Button } from 'react-native-paper';
// Hooks para leer parámetros de la URL y navegar.
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
// Hook que da los márgenes seguros de la pantalla.
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Funciones de Firebase para leer datos en tiempo real.
import { onValue, ref } from 'firebase/database';
// Componente de imagen optimizado de Expo.
import { Image } from 'expo-image';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Instancia de la base de datos.
import database from '../../firebaseConfig';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';
// Tipo y funciones para leer archivos de Supabase.
import {
  Archivo,
  carpetaDeMascota,
  formatearTamano,
  listarArchivos,
  listarArchivosDeMascota,
} from '../../lib/multimedia-storage';

// Tipo con los nombres de iconos válidos de Ionicons.
type IconName = ComponentProps<typeof Ionicons>['name'];

// Tipos de datos que se leen de Firebase.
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

// Convierte una fecha "dd/mm/aaaa" a milisegundos (0 si no es válida).
const parseFecha = (fecha?: string) => {
  // Comprueba que el texto tenga el formato dd/mm/aaaa y separa sus partes.
  const coincidencia = (fecha ?? '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  // Si no tiene el formato, devuelve 0.
  if (!coincidencia) return 0;
  // Crea la fecha (año, mes - 1, día) y la devuelve en milisegundos.
  return new Date(
    Number(coincidencia[3]),
    Number(coincidencia[2]) - 1,
    Number(coincidencia[1])
  ).getTime();
};

// Convierte milisegundos a texto "dd/mm/aaaa".
const formatearTimestamp = (ms: number) => {
  // Crea la fecha a partir de los milisegundos.
  const fecha = new Date(ms);
  // Día con dos dígitos.
  const dia = String(fecha.getDate()).padStart(2, '0');
  // Mes con dos dígitos.
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  // Une todo como dd/mm/aaaa.
  return `${dia}/${mes}/${fecha.getFullYear()}`;
};

// Devuelve la fecha del elemento o, si no tiene, la calculada desde su timestamp.
const formatearFecha = (item: { fecha?: string; timestamp?: number }) => {
  // Fecha escrita, sin espacios.
  const fecha = (item.fecha ?? '').trim();
  // Si existe, la usa.
  if (fecha) return fecha;
  // Si no, usa el timestamp; si tampoco hay, "Sin fecha".
  return item.timestamp ? formatearTimestamp(item.timestamp) : 'Sin fecha';
};

// Normaliza un nombre para compararlo: sin acentos, en minúsculas y con espacios simples.
// Así "Firulais", " firulais " y "Firuláis" se consideran la misma mascota.
const normalizarNombre = (texto?: string | null) =>
  (texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

// Devuelve el dato como texto o un texto de respaldo si está vacío.
const valor = (dato: unknown, respaldo = 'No registrado') => {
  // Si el dato no existe, devuelve el respaldo.
  if (dato === null || dato === undefined) return respaldo;
  // Lo convierte a texto sin espacios.
  const texto = String(dato).trim();
  // Si quedó vacío devuelve el respaldo.
  return texto ? texto : respaldo;
};

// Busca las fotos de una mascota (primero en su carpeta, luego en todas las carpetas).
const obtenerFotosDeMascota = async (nombre: string): Promise<Archivo[]> => {
  // Busca los archivos en la carpeta de la mascota.
  let lista = await listarArchivosDeMascota(nombre);
  // Si no encontró nada:
  if (lista.length === 0) {
    // lista todas las carpetas de mascotas,
    const todas = await listarArchivos('mascotas');
    // calcula el nombre de la carpeta en minúsculas
    const carpeta = carpetaDeMascota(nombre).toLowerCase();
    // y se queda con los archivos que están dentro de esa carpeta.
    lista = todas.filter((archivo) =>
      archivo.path.toLowerCase().startsWith(`${carpeta}/`)
    );
  }
  // Ordena del más nuevo al más viejo.
  return lista.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));
};

// Fila con icono, etiqueta y valor para mostrar un dato.
const Detalle = ({
  icon,
  label,
  value,
}: {
  icon: IconName;
  label: string;
  value: string;
}) => (
  // Fila.
  <View style={styles.detalleRow}>
    {/* Icono. */}
    <Ionicons name={icon} size={16} color="#570707" style={styles.detalleIcon} />
    {/* Etiqueta, por ejemplo "Color:". */}
    <Text style={styles.detalleLabel}>{label}:</Text>
    {/* Valor. */}
    <Text style={styles.detalleValue}>{value}</Text>
  </View>
);

// Componente de la pantalla de historial.
export default function Historial() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;
  // Nombre del paciente elegido, recibido por parámetro en la URL (?nombre=...).
  // Lee los parámetros de la URL.
  const params = useLocalSearchParams<{ nombre?: string }>();
  // Si el parámetro llega como lista, toma el primero.
  const nombreParam = Array.isArray(params.nombre) ? params.nombre[0] : params.nombre;
  // Nombre elegido sin espacios (vacío si no hay).
  const nombreSeleccionado = (nombreParam ?? '').trim();

  // Datos cargados, filtros, estados de carga y estado de la ventana de detalle.
  // Lista de pacientes.
  const [pacientes, setPacientes] = useState<PacienteData[]>([]);
  // Lista de consultas.
  const [consultas, setConsultas] = useState<ConsultaItem[]>([]);
  // Lista de reservas.
  const [reservas, setReservas] = useState<ReservaItem[]>([]);
  // Archivos del paciente elegido.
  const [archivos, setArchivos] = useState<Archivo[]>([]);
  // Texto del buscador de pacientes.
  const [filtroPaciente, setFiltroPaciente] = useState('');
  // true mientras cargan los datos de Firebase.
  const [cargandoDatos, setCargandoDatos] = useState(true);
  // true mientras cargan las fotos.
  const [cargandoFotos, setCargandoFotos] = useState(true);
  // true mientras se recarga deslizando hacia abajo.
  const [actualizando, setActualizando] = useState(false);
  // true si hubo error al cargar las fotos.
  const [errorFotos, setErrorFotos] = useState(false);
  // Si la ventana de detalle está abierta.
  const [modalVisible, setModalVisible] = useState(false);
  // Paciente que se muestra en la ventana de detalle.
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState<PacienteData | null>(null);
  // Fotos de la ventana de detalle.
  const [fotosModal, setFotosModal] = useState<Archivo[]>([]);
  // true mientras cargan las fotos de la ventana.
  const [cargandoFotosModal, setCargandoFotosModal] = useState(false);
  // Mapa nombre -> URL de la foto principal de cada paciente.
  const [fotosPrincipales, setFotosPrincipales] = useState<Record<string, string>>({});

  // Escucha en tiempo real pacientes, consultas y reservas de la cuenta.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/pacientes".
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
    // Referencia a "usuarios/<uid>/consultas".
    const consultasRef = ref(database, rutaCuenta(cuenta, 'consultas'));
    // Referencia a "usuarios/<uid>/reservas".
    const reservasRef = ref(database, rutaCuenta(cuenta, 'reservas'));

    // Escucha los pacientes; onValue devuelve la función para dejar de escuchar.
    const unsubPacientes = onValue(pacientesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val() as Record<string, any> | null;
      // Si hay datos, convierte cada entrada [id, datos] en un paciente.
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
      // Quita pacientes repetidos con el mismo nombre.
      // Se queda con el primero de cada nombre (ignora mayúsculas).
      const unicos = lista.filter(
        (paciente, indice) =>
          lista.findIndex(
            (otro) =>
              otro.nombre.trim().toLowerCase() === paciente.nombre.trim().toLowerCase()
          ) === indice
      );
      // Guarda la lista en el estado.
      setPacientes(unicos);
      // Termina la carga.
      setCargandoDatos(false);
    });

    // Escucha las consultas.
    const unsubConsultas = onValue(consultasRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val() as Record<string, any> | null;
      // Guarda las consultas (o una lista vacía si no hay).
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
              // El timestamp solo se usa si es un número.
              timestamp:
                typeof item?.timestamp === 'number' ? item.timestamp : undefined,
            }))
          : []
      );
    });

    // Escucha las reservas.
    const unsubReservas = onValue(reservasRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val() as Record<string, any> | null;
      // Guarda las reservas (o una lista vacía si no hay).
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

    // Al salir de la pantalla se deja de escuchar Firebase.
    return () => {
      // Deja de escuchar pacientes,
      unsubPacientes();
      // consultas
      unsubConsultas();
      // y reservas.
      unsubReservas();
    };
  }, [cuenta]);

  // Carga las fotos del paciente elegido cada vez que cambia.
  useEffect(() => {
    // Marca para no actualizar el estado si se sale de la pantalla.
    let activo = true;
    const iniciar = async () => {
      // Espera un instante para que el estado se actualice fuera del efecto.
      await Promise.resolve();
      // Si no hay paciente elegido:
      if (!nombreSeleccionado) {
        // vacía las fotos y quita los indicadores.
        if (activo) {
          setArchivos([]);
          setErrorFotos(false);
          setCargandoFotos(false);
        }
        return;
      }
      // Activa el indicador de carga de fotos.
      if (activo) setCargandoFotos(true);
      try {
        // Busca las fotos del paciente elegido.
        const lista = await obtenerFotosDeMascota(nombreSeleccionado);
        // Si la pantalla sigue activa, guarda las fotos y quita el error.
        if (activo) {
          setArchivos(lista);
          setErrorFotos(false);
        }
      } catch (error: any) {
        // Si falla, lo muestra en consola, vacía las fotos y marca el error.
        console.error('Error al cargar las fotos del historial:', error);
        if (activo) {
          setArchivos([]);
          setErrorFotos(true);
        }
      } finally {
        // Al terminar, quita el indicador de carga.
        if (activo) setCargandoFotos(false);
      }
    };
    // Ejecuta la carga.
    iniciar();
    return () => {
      // Al salir o cambiar de paciente, marca como inactivo.
      activo = false;
    };
  }, [nombreSeleccionado]);

  // Al volver a esta pantalla (por ejemplo, después de subir fotos en la galería)
  // se recargan las fotos del paciente en silencio, sin mostrar el indicador de carga.
  useFocusEffect(
    useCallback(() => {
      // Sin paciente elegido no hay nada que recargar.
      if (!nombreSeleccionado) return;
      // Marca para no actualizar el estado si se sale de la pantalla.
      let activo = true;
      obtenerFotosDeMascota(nombreSeleccionado)
        .then((lista) => {
          if (activo) {
            setArchivos(lista);
            setErrorFotos(false);
          }
        })
        .catch((error) => console.error('Error al recargar las fotos del historial:', error));
      return () => {
        activo = false;
      };
    }, [nombreSeleccionado])
  );

  // Busca la primera foto de cada paciente para mostrarla como avatar en la lista.
  useEffect(() => {
    // Marca para no actualizar el estado si se sale de la pantalla.
    let activo = true;
    const cargar = async () => {
      // Objeto donde se guardan las fotos encontradas.
      const resultado: Record<string, string> = {};
      // Busca las fotos de todos los pacientes a la vez.
      await Promise.all(
        pacientes.map(async (item) => {
          try {
            // Fotos del paciente.
            const lista = await obtenerFotosDeMascota(item.nombre);
            // Primera imagen de la lista.
            const foto = lista.find((archivo) => archivo.esImagen);
            // Si hay imagen, la guarda con el nombre del paciente en minúsculas.
            if (foto) {
              resultado[item.nombre.trim().toLowerCase()] = foto.url;
            }
          } catch {
            // Sin foto principal para este paciente.
          }
        })
      );
      // Guarda todas las fotos principales en el estado.
      if (activo) setFotosPrincipales(resultado);
    };
    // Solo busca si hay pacientes.
    if (pacientes.length > 0) {
      cargar();
    }
    return () => {
      // Al salir de la pantalla marca como inactivo.
      activo = false;
    };
  }, [pacientes]);

  // Recarga las fotos al deslizar hacia abajo.
  const refrescar = async () => {
    // Activa el indicador de recarga.
    setActualizando(true);
    try {
      // Si hay paciente elegido, vuelve a cargar sus fotos.
      if (nombreSeleccionado) {
        const lista = await obtenerFotosDeMascota(nombreSeleccionado);
        setArchivos(lista);
        setErrorFotos(false);
      }
    } catch (error: any) {
      // Si falla, lo muestra en consola y marca el error.
      console.error('Error al actualizar las fotos del historial:', error);
      setErrorFotos(true);
    } finally {
      // Quita el indicador de recarga.
      setActualizando(false);
    }
  };

  // Abre el archivo en el navegador o en la app correspondiente.
  const abrirArchivo = async (archivo: Archivo) => {
    try {
      // Abre la URL del archivo.
      await Linking.openURL(archivo.url);
    } catch {
      // El archivo no se pudo abrir.
    }
  };

  // Abre la ventana de detalle de un paciente y carga sus fotos.
  const seleccionarPaciente = async (paciente: PacienteData) => {
    // Guarda el paciente elegido.
    setPacienteSeleccionado(paciente);
    // Abre la ventana de detalle.
    setModalVisible(true);
    // Activa el indicador de carga de la ventana.
    setCargandoFotosModal(true);
    try {
      // Busca las fotos del paciente.
      const lista = await obtenerFotosDeMascota(paciente.nombre);
      // Las guarda para mostrarlas en la ventana.
      setFotosModal(lista);
    } catch (error: any) {
      // Si falla, lo muestra en consola y deja la lista vacía.
      console.error('Error al cargar fotos del modal:', error);
      setFotosModal([]);
    } finally {
      // Quita el indicador de carga de la ventana.
      setCargandoFotosModal(false);
    }
  };

  // Vuelve a la lista de pacientes quitando el parámetro "nombre".
  const cambiarPaciente = () => {
    // Vacía las fotos.
    setArchivos([]);
    // Quita el error.
    setErrorFotos(false);
    // Borra el parámetro "nombre" de la URL (vuelve a la lista).
    router.setParams({ nombre: '' });
  };

  // Datos del paciente elegido (comparando nombres en minúsculas).
  // Nombre elegido en minúsculas.
  const objetivo = normalizarNombre(nombreSeleccionado);
  // Busca el paciente con ese nombre.
  const paciente = pacientes.find(
    (item) => normalizarNombre(item.nombre) === objetivo
  );

  // Consultas del paciente, de la más reciente a la más antigua.
  // Si hay paciente elegido:
  const consultasPaciente = objetivo
    // copia las consultas,
    ? [...consultas]
        // deja solo las de esa mascota
        .filter((item) => normalizarNombre(item.nombreMascota) === objetivo)
        // y las ordena por fecha (más nueva primero).
        .sort(
          (a, b) =>
            (b.timestamp ?? parseFecha(b.fecha)) -
            (a.timestamp ?? parseFecha(a.fecha))
        )
    // Si no hay paciente elegido, lista vacía.
    : [];

  // Reservas del paciente, de la más reciente a la más antigua.
  // Si hay paciente elegido:
  const reservasPaciente = objetivo
    // copia las reservas,
    ? [...reservas]
        // deja las de esa mascota (o cuyo dueño tenga ese nombre)
        .filter(
          (item) =>
            normalizarNombre(item.mascota) === objetivo ||
            normalizarNombre(item['dueño']) === objetivo
        )
        // y las ordena por fecha (más nueva primero).
        .sort(
          (a, b) =>
            (parseFecha(b.fecha) || b.timestamp || 0) -
            (parseFecha(a.fecha) || a.timestamp || 0)
        )
    // Si no hay paciente elegido, lista vacía.
    : [];

  // Datos del paciente; si faltan se completan con la última consulta.
  // Consulta más reciente.
  const ultimaConsulta = consultasPaciente[0];
  // Toma cada dato del paciente o, si no lo tiene, de la última consulta.
  const datosPaciente = {
    especie: paciente?.especie || ultimaConsulta?.especie || '',
    raza: paciente?.raza || ultimaConsulta?.raza || '',
    color: paciente?.color || ultimaConsulta?.color || '',
    edad: paciente?.edad || Number(ultimaConsulta?.edad) || 0,
    dueno: ultimaConsulta?.nombreDueno || '',
    telefono: ultimaConsulta?.telefono || '',
    direccion: ultimaConsulta?.direccion || '',
  };

  // Separa las imágenes de los demás documentos.
  // Archivos que son imágenes.
  const imagenes = archivos.filter((archivo) => archivo.esImagen);
  // Archivos que no son imágenes.
  const documentos = archivos.filter((archivo) => !archivo.esImagen);

  // Devuelve la foto principal de un paciente (si tiene).
  // Busca la foto por el nombre en minúsculas.
  const fotoDePaciente = (nombre: string) =>
    fotosPrincipales[nombre.trim().toLowerCase()];

  // Primera foto del paciente mostrado en la ventana de detalle.
  const fotoModal = fotosModal.find((archivo) => archivo.esImagen)?.url;

  // Pacientes que coinciden con el texto del buscador.
  const pacientesFiltrados = pacientes.filter((item) => {
    // Texto del buscador en minúsculas.
    const texto = filtroPaciente.trim().toLowerCase();
    // Si el buscador está vacío, muestra todos.
    if (!texto) return true;
    // Coincide si el nombre, la especie o la raza contienen el texto.
    return (
      item.nombre.toLowerCase().includes(texto) ||
      item.especie.toLowerCase().includes(texto) ||
      item.raza.toLowerCase().includes(texto)
    );
  });

  // Inicio del día de hoy, para saber si una reserva es próxima o pasada.
  const inicioDeHoy = (() => {
    // Fecha y hora actual.
    const hoy = new Date();
    // Misma fecha a las 00:00, en milisegundos.
    return new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  })();

  // Indica si una reserva es "proxima" o "pasada".
  const estadoReserva = (reserva: ReservaItem) => {
    // Fecha de la reserva en milisegundos.
    const fecha = parseFecha(reserva.fecha);
    // Si no tiene fecha válida, no tiene estado.
    if (!fecha) return null;
    // Si es de hoy en adelante es "proxima"; si no, "pasada".
    return fecha >= inicioDeHoy ? 'proxima' : 'pasada';
  };

  // Interfaz de la pantalla.
  return (
    // Fragmento: agrupa el contenido y la ventana sin agregar otro contenedor.
    <>
    {/* Contenido principal desplazable */}
    <ScrollView
      style={styles.container}
      // Márgenes según la pantalla.
      contentContainerStyle={[
        anchoContenido,
        styles.content,
        {
          paddingTop: insets.top + 70,
          paddingBottom: 80 + insets.bottom,
        },
      ]}
      // Permite recargar deslizando hacia abajo.
      refreshControl={
        <RefreshControl refreshing={actualizando} onRefresh={refrescar} />
      }
      // Ajusta el contenido cuando aparece el teclado (iOS).
      automaticallyAdjustKeyboardInsets
      // Permite tocar botones con el teclado abierto.
      keyboardShouldPersistTaps="handled"
    >
      {/* Si no hay paciente elegido se muestra la lista; si hay, su historial */}
      {!nombreSeleccionado ? (
        <>
          {/* ---------- Lista de pacientes ---------- */}
          {/* Título. */}
          <Text style={styles.title}>Historial</Text>
          {/* Texto de explicación. */}
          <Text style={styles.subtitle}>
            Selecciona un paciente para ver sus fotos, reservas y consultas.
          </Text>

          {/* Buscador de pacientes. */}
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar paciente por nombre, especie o raza..."
            placeholderTextColor="#999"
            // Valor actual del buscador.
            value={filtroPaciente}
            // Actualiza el filtro al escribir.
            onChangeText={setFiltroPaciente}
          />

          {/* Si carga muestra el indicador; si no hay pacientes, un aviso; si la búsqueda no encuentra nada, otro aviso; si no, la lista. */}
          {cargandoDatos ? (
            // Caja de carga.
            <View style={styles.centered}>
              <ActivityIndicator size="large" color="#5e5d62" />
              <Text style={styles.loadingText}>Cargando pacientes...</Text>
            </View>
          ) : pacientes.length === 0 ? (
            // Caja de lista vacía.
            <View style={styles.emptyState}>
              <Ionicons name="paw-outline" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No hay pacientes registrados</Text>
              <Text style={styles.emptyHint}>
                Crea un paciente para comenzar su historial.
              </Text>
              {/* Botón que lleva a la pantalla de pacientes. */}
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
            // Aviso de búsqueda sin resultados.
            <Text style={styles.emptySection}>No se encontraron pacientes.</Text>
          ) : (
            // Recorre los pacientes filtrados.
            pacientesFiltrados.map((item) => (
              // Fila del paciente; al tocarla abre la ventana de detalle.
              <TouchableOpacity
                key={item.id}
                style={styles.pacienteItem}
                onPress={() => seleccionarPaciente(item)}
                activeOpacity={0.85}
              >
                {/* Si el paciente tiene foto la muestra; si no, un círculo con huella. */}
                {fotoDePaciente(item.nombre) ? (
                  // Foto del paciente.
                  <Image
                    source={{ uri: fotoDePaciente(item.nombre) }}
                    style={styles.pacienteIcon}
                    contentFit="cover"
                  />
                ) : (
                  // Círculo con huella.
                  <View style={styles.pacienteIcon}>
                    <Ionicons name="paw" size={22} color="#fff" />
                  </View>
                )}
                {/* Datos del paciente. */}
                <View style={styles.pacienteInfo}>
                  {/* Nombre. */}
                  <Text style={styles.pacienteNombre}>{item.nombre}</Text>
                  {/* Especie y raza. */}
                  <Text style={styles.pacienteMeta}>
                    {[item.especie, item.raza].filter(Boolean).join(' · ') ||
                      'Sin especie'}
                  </Text>
                  {/* Color y edad. */}
                  <Text style={styles.pacienteMeta}>
                    Color: {valor(item.color, 'N/A')} · Edad: {item.edad || 'N/A'}
                  </Text>
                </View>
                {/* Flecha a la derecha. */}
                <Ionicons name="chevron-forward" size={20} color="#bbb" />
              </TouchableOpacity>
            ))
          )}
        </>
      ) : (
        <>
          {/* ---------- Historial del paciente elegido ---------- */}
          {/* Fila con el título y el botón "Cambiar". */}
          <View style={styles.titleRow}>
            {/* Textos del título. */}
            <View style={styles.titleText}>
              {/* Título con el nombre del paciente. */}
              <Text style={styles.title}>Historial de {nombreSeleccionado}</Text>
              {/* Subtítulo. */}
              <Text style={styles.subtitle}>Fotos, reservas y consultas</Text>
            </View>
            {/* Botón que vuelve a la lista de pacientes. */}
            <TouchableOpacity
              style={styles.switchButton}
              onPress={cambiarPaciente}
              activeOpacity={0.85}
            >
              {/* Icono de intercambio. */}
              <Ionicons name="swap-horizontal" size={18} color="#570707" />
              {/* Texto del botón. */}
              <Text style={styles.switchText}>Cambiar</Text>
            </TouchableOpacity>
          </View>

          {/* Tarjeta con los datos del paciente */}
          {/* Tarjeta del paciente. */}
          <View style={styles.pacienteCard}>
            {/* Encabezado de la tarjeta. */}
            <View style={styles.pacienteCardHeader}>
              {/* Si hay fotos muestra la primera; si no, un círculo con huella. */}
              {imagenes[0] ? (
                // Foto principal.
                <Image
                  source={{ uri: imagenes[0].url }}
                  style={styles.pacienteIconLarge}
                  contentFit="cover"
                />
              ) : (
                // Círculo con huella.
                <View style={styles.pacienteIconLarge}>
                  <Ionicons name="paw" size={26} color="#fff" />
                </View>
              )}
              {/* Nombre y especie. */}
              <View style={styles.pacienteCardTitle}>
                {/* Nombre del paciente. */}
                <Text style={styles.pacienteCardNombre}>{nombreSeleccionado}</Text>
                {/* Especie y raza. */}
                <Text style={styles.pacienteCardMeta}>
                  {[datosPaciente.especie, datosPaciente.raza]
                    .filter(Boolean)
                    .join(' · ') || 'Sin especie'}
                </Text>
              </View>
            </View>
            {/* Fila del color. */}
            <Detalle
              icon="color-palette-outline"
              label="Color"
              value={valor(datosPaciente.color)}
            />
            {/* Fila de la edad. */}
            <Detalle
              icon="calendar-outline"
              label="Edad"
              value={
                datosPaciente.edad ? `${datosPaciente.edad} años` : 'No registrada'
              }
            />
            {/* Fila del dueño. */}
            <Detalle icon="person-outline" label="Dueño" value={valor(datosPaciente.dueno)} />
            {/* Fila del teléfono. */}
            <Detalle
              icon="call-outline"
              label="Teléfono"
              value={valor(datosPaciente.telefono)}
            />
            {/* Fila de la dirección. */}
            <Detalle
              icon="location-outline"
              label="Dirección"
              value={valor(datosPaciente.direccion)}
            />
          </View>

          {/* Resumen: cantidad de consultas, reservas y fotos */}
          {/* Fila con tres tarjetas de resumen. */}
          <View style={styles.summaryRow}>
            {/* Tarjeta de consultas. */}
            <View style={styles.summaryCard}>
              <Ionicons name="clipboard-outline" size={22} color="#570707" />
              <Text style={styles.summaryNumber}>{consultasPaciente.length}</Text>
              <Text style={styles.summaryLabel}>Consultas</Text>
            </View>
            {/* Tarjeta de reservas. */}
            <View style={styles.summaryCard}>
              <Ionicons name="calendar-outline" size={22} color="#0dd9ef" />
              <Text style={styles.summaryNumber}>{reservasPaciente.length}</Text>
              <Text style={styles.summaryLabel}>Reservas</Text>
            </View>
            {/* Tarjeta de fotos. */}
            <View style={styles.summaryCard}>
              <Ionicons name="images-outline" size={22} color="#bd1849" />
              <Text style={styles.summaryNumber}>{imagenes.length}</Text>
              <Text style={styles.summaryLabel}>Fotos</Text>
            </View>
          </View>

          {/* Sección de fotos y documentos */}
          {/* Fila con el título y el botón de galería. */}
          <View style={styles.sectionHeaderRow}>
            {/* Título con la cantidad de fotos. */}
            <Text style={styles.sectionTitle}>Fotos ({imagenes.length})</Text>
            {/* Botón que abre la galería de la mascota. */}
            <Button
              mode="outlined"
              compact
              icon="images-outline"
              textColor="#030303"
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

          {/* Si carga muestra el indicador; si hubo error, un aviso; si no hay archivos, otro aviso; si no, los archivos. */}
          {cargandoFotos ? (
            // Caja de carga.
            <View style={styles.inlineLoading}>
              <ActivityIndicator size="small" color="#5e5d62" />
              <Text style={styles.loadingText}>Cargando fotos...</Text>
            </View>
          ) : errorFotos ? (
            // Aviso de error.
            <Text style={styles.emptySection}>No se pudieron cargar las fotos.</Text>
          ) : archivos.length === 0 ? (
            // Caja de "sin fotos".
            <View style={styles.emptyCard}>
              <Ionicons name="images-outline" size={36} color="#ccc" />
              <Text style={styles.emptyCardText}>
                Este paciente aún no tiene fotos.
              </Text>
              {/* Botón que lleva a la galería para agregar fotos. */}
              <Button
                mode="contained"
                icon="camera"
                onPress={() =>
                  router.push({
                    pathname: '/mascota',
                    params: { nombre: nombreSeleccionado },
                  })
                }
                textColor="#f2eeee"
                style={styles.primaryButton}
              >
                Agregar fotos
              </Button>
            </View>
          ) : (
            <>
              {/* Solo si hay imágenes. */}
              {imagenes.length > 0 && (
                // Cuadrícula de fotos.
                <View style={styles.photoGrid}>
                  {/* Una tarjeta por cada imagen. */}
                  {imagenes.map((archivo) => (
                    // Tarjeta; al tocarla abre la foto.
                    <TouchableOpacity
                      key={archivo.path}
                      style={styles.photoCard}
                      onPress={() => abrirArchivo(archivo)}
                      activeOpacity={0.85}
                    >
                      {/* Foto. */}
                      <Image
                        source={{ uri: archivo.url }}
                        style={styles.photo}
                        contentFit="cover"
                      />
                      {/* Nombre del archivo. */}
                      <Text style={styles.photoName} numberOfLines={1}>
                        {archivo.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Solo si hay documentos. */}
              {documentos.length > 0 && (
                <>
                  {/* Subtítulo con la cantidad de documentos. */}
                  <Text style={styles.subSectionTitle}>
                    Documentos ({documentos.length})
                  </Text>
                  {/* Una fila por cada documento. */}
                  {documentos.map((archivo) => (
                    // Fila; al tocarla abre el documento.
                    <TouchableOpacity
                      key={archivo.path}
                      style={styles.docRow}
                      onPress={() => abrirArchivo(archivo)}
                      activeOpacity={0.85}
                    >
                      {/* Icono de documento. */}
                      <Ionicons
                        name="document-text-outline"
                        size={24}
                        color="#570707"
                      />
                      {/* Nombre y tamaño del documento. */}
                      <View style={styles.docInfo}>
                        <Text style={styles.docName} numberOfLines={1}>
                          {archivo.name}
                        </Text>
                        <Text style={styles.docMeta}>
                          {formatearTamano(archivo.size)}
                        </Text>
                      </View>
                      {/* Icono de abrir. */}
                      <Ionicons name="open-outline" size={18} color="#0dd9ef" />
                    </TouchableOpacity>
                  ))}
                </>
              )}
            </>
          )}

          {/* Sección de reservas */}
          {/* Título con la cantidad de reservas. */}
          <Text style={styles.sectionTitle}>
            Reservas ({reservasPaciente.length})
          </Text>
          {/* Si no hay reservas muestra un aviso; si hay, muestra cada una. */}
          {reservasPaciente.length === 0 ? (
            // Aviso de lista vacía.
            <Text style={styles.emptySection}>
              Sin reservas registradas para este paciente.
            </Text>
          ) : (
            // Recorre las reservas del paciente.
            reservasPaciente.map((reserva) => {
              // Calcula si la reserva es próxima o pasada.
              const estado = estadoReserva(reserva);
              // Dibuja la tarjeta de la reserva.
              return (
                // Tarjeta.
                <View key={reserva.id} style={styles.card}>
                  {/* Encabezado de la tarjeta. */}
                  <View style={styles.cardHeaderRow}>
                    {/* Círculo con icono de calendario. */}
                    <View style={styles.cardIcon}>
                      <Ionicons name="calendar" size={20} color="#fff" />
                    </View>
                    {/* Servicio, fecha y hora. */}
                    <View style={styles.cardHeaderText}>
                      <Text style={styles.cardTitle}>
                        {valor(reserva.servicio, 'Reserva')}
                      </Text>
                      <Text style={styles.cardMeta}>
                        {formatearFecha(reserva)}
                        {reserva.hora ? ` · ${reserva.hora}` : ''}
                      </Text>
                    </View>
                    {/* Etiqueta "Próxima" o "Pasada" (solo si la fecha es válida). */}
                    {estado && (
                      // Etiqueta con color según el estado.
                      <View
                        style={[
                          styles.estadoBadge,
                          estado === 'proxima'
                            ? styles.estadoProxima
                            : styles.estadoPasada,
                        ]}
                      >
                        {/* Texto con color según el estado. */}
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
                  {/* Fila de la mascota. */}
                  <Detalle
                    icon="paw-outline"
                    label="Mascota"
                    value={valor(reserva.mascota)}
                  />
                  {/* Fila del dueño. */}
                  <Detalle
                    icon="person-outline"
                    label="Dueño"
                    value={valor(reserva['dueño'])}
                  />
                </View>
              );
            })
          )}

          {/* Sección de consultas */}
          {/* Título con la cantidad de consultas. */}
          <Text style={styles.sectionTitle}>
            Consultas ({consultasPaciente.length})
          </Text>
          {/* Si no hay consultas muestra un aviso; si hay, muestra cada una. */}
          {consultasPaciente.length === 0 ? (
            // Aviso de lista vacía.
            <Text style={styles.emptySection}>
              Sin consultas registradas para este paciente.
            </Text>
          ) : (
            // Recorre las consultas del paciente.
            consultasPaciente.map((consulta) => (
              // Tarjeta de la consulta.
              <View key={consulta.id} style={styles.card}>
                {/* Encabezado de la tarjeta. */}
                <View style={styles.cardHeaderRow}>
                  {/* Círculo rojo con icono. */}
                  <View style={[styles.cardIcon, styles.cardIconRed]}>
                    <Ionicons name="clipboard" size={20} color="#fff" />
                  </View>
                  {/* Título y fecha. */}
                  <View style={styles.cardHeaderText}>
                    <Text style={styles.cardTitle}>Consulta</Text>
                    <Text style={styles.cardMeta}>{formatearFecha(consulta)}</Text>
                  </View>
                </View>
                {/* Fila del motivo. */}
                <Detalle
                  icon="clipboard-outline"
                  label="Motivo"
                  value={valor(consulta.motivoConsulta)}
                />
                {/* Fila del diagnóstico. */}
                <Detalle
                  icon="medkit-outline"
                  label="Diagnóstico"
                  value={valor(consulta.diagnostico)}
                />
                {/* Fila del tratamiento. */}
                <Detalle
                  icon="flask-outline"
                  label="Tratamiento"
                  value={valor(consulta.tratamiento)}
                />
                {/* Fila del peso. */}
                <Detalle
                  icon="fitness-outline"
                  label="Peso"
                  value={valor(consulta.peso)}
                />
                {/* Fila del dueño. */}
                <Detalle
                  icon="person-outline"
                  label="Dueño"
                  value={valor(consulta.nombreDueno)}
                />
                {/* Fila del teléfono. */}
                <Detalle
                  icon="call-outline"
                  label="Teléfono"
                  value={valor(consulta.telefono)}
                />
                {/* Fila de la dirección. */}
                <Detalle
                  icon="location-outline"
                  label="Dirección"
                  value={valor(consulta.direccion)}
                />
              </View>
            ))
          )}

          {/* Botón para ir al asistente de IA */}
          {/* Botón que lleva a la pantalla de IA. */}
          <Button
            mode="contained"
            icon="chatbubble-ellipses-outline"
            onPress={() => router.push('/ia')}
            style={styles.iaButton}
            // Texto (e icono) del botón en negro.
            textColor="#f2eeee"
          >
            Entrar a la inteligencia artificial
          </Button>
        </>
      )}
    </ScrollView>

    {/* Ventana de detalle del paciente con sus fotos */}
    {/* Ventana que ocupa toda la pantalla. */}
    <Modal
      // Visible si modalVisible es true.
      visible={modalVisible}
      animationType="slide"
      transparent={false}
      // Al presionar "atrás" en Android, la cierra.
      onRequestClose={() => setModalVisible(false)}
    >
      {/* Contenido de la ventana. */}
      <View style={styles.modalContainer}>
        {/* Encabezado de la ventana. */}
        <View style={styles.modalHeader}>
          {/* Botón para cerrar la ventana. */}
          <TouchableOpacity
            style={styles.modalCloseButton}
            onPress={() => setModalVisible(false)}
          >
            <Text style={styles.modalCloseText}>�o.</Text>
          </TouchableOpacity>
          {/* Avatar y datos del paciente. */}
          <View style={styles.modalContent}>
            {/* Si hay foto la muestra; si no, un círculo con huella. */}
            {fotoModal ? (
              // Foto del paciente.
              <Image
                source={{ uri: fotoModal }}
                style={styles.modalAvatar}
                contentFit="cover"
              />
            ) : (
              // Círculo con huella.
              <View style={styles.modalAvatar}>
                <Ionicons name="paw" size={40} color="#fff" />
              </View>
            )}
            {/* Datos del paciente. */}
            <View style={styles.modalInfo}>
              {/* Nombre. */}
              <Text style={styles.modalNombre}>{pacienteSeleccionado?.nombre || ''}</Text>
              {/* Especie y raza. */}
              <Text style={styles.modalEspecie}>
                {[pacienteSeleccionado?.especie, pacienteSeleccionado?.raza]
                  .filter(Boolean)
                  .join(' · ') || 'Sin especie'}
              </Text>
              {/* Color y edad. */}
              <Text style={styles.modalMeta}>
                Color: {valor(pacienteSeleccionado?.color, 'N/A')} · Edad:
                {pacienteSeleccionado?.edad || 'N/A'} años
              </Text>
            </View>
          </View>
        </View>

        {/* Sección de fotos. */}
        <View style={styles.modalFotosContainer}>
          {/* Título. */}
          <Text style={styles.modalFotosTitle}>Fotos del paciente</Text>
          {/* Si carga muestra el indicador; si no hay fotos, un aviso; si hay, la cuadrícula. */}
          {cargandoFotosModal ? (
            // Caja de carga.
            <View style={styles.modalCentered}>
              <ActivityIndicator size="large" color="#5e5d62" />
            </View>
          ) : fotosModal.length === 0 ? (
            // Caja de "sin fotos".
            <View style={styles.modalEmpty}>
              <Text style={styles.modalEmptyText}>Sin fotos registradas</Text>
            </View>
          ) : (
            // Cuadrícula de fotos.
            <View style={styles.modalPhotoGrid}>
              {/* Una tarjeta por cada foto. */}
              {fotosModal.map((archivo) => (
                // Tarjeta; al tocarla abre la foto.
                <TouchableOpacity
                  key={archivo.path}
                  style={styles.modalPhotoCard}
                  onPress={() => abrirArchivo(archivo)}
                  activeOpacity={0.85}
                >
                  {/* Foto. */}
                  <Image
                    source={{ uri: archivo.url }}
                    style={styles.modalPhoto}
                    contentFit="cover"
                  />
                  {/* Nombre del archivo. */}
                  <Text style={styles.modalPhotoName} numberOfLines={1}>
                    {archivo.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Pie de la ventana. */}
        <View style={styles.modalFooter}>
          {/* Botón para cerrar la ventana. */}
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
  centered: {
    alignItems: 'center',
    marginTop: 40,
    gap: 8,
  },
  title: {
    fontSize: fs(24),
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  subtitle: {
    fontSize: fs(14),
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
    fontSize: fs(12),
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
    fontSize: fs(14),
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
    fontSize: fs(17),
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteMeta: {
    fontSize: fs(13),
    color: '#5e5d62',
    marginTop: 2,
  },
  emptyState: {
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
  },
  emptySection: {
    fontSize: fs(14),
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
    fontSize: fs(15),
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
    fontSize: fs(20),
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteCardMeta: {
    fontSize: fs(14),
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
    fontSize: fs(13),
    fontWeight: '700',
    color: '#5e5d62',
    marginRight: 4,
  },
  detalleValue: {
    flex: 1,
    fontSize: fs(13),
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
    fontSize: fs(22),
    fontWeight: 'bold',
    color: '#333',
    marginTop: 4,
  },
  summaryLabel: {
    fontSize: fs(12),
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
    fontSize: fs(17),
    fontWeight: 'bold',
    color: '#570707',
    marginTop: 16,
    marginBottom: 8,
    flexShrink: 1,
  },
  subSectionTitle: {
    fontSize: fs(15),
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
    fontSize: fs(11),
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
    fontSize: fs(14),
    fontWeight: '600',
    color: '#333',
  },
  docMeta: {
    fontSize: fs(12),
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
    fontSize: fs(15),
    fontWeight: 'bold',
    color: '#570707',
  },
  cardMeta: {
    fontSize: fs(13),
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
    fontSize: fs(11),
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
    fontSize: fs(24),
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
    fontSize: fs(24),
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  modalEspecie: {
    fontSize: fs(16),
    color: '#5e5d62',
    marginBottom: 8,
  },
  modalMeta: {
    fontSize: fs(14),
    color: '#888',
  },
  modalFotosContainer: {
    padding: 16,
  },
  modalFotosTitle: {
    fontSize: fs(18),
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
    fontSize: fs(16),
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
    fontSize: fs(10),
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
