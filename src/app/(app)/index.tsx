// Pantalla de inicio (panel de control): resumen de pacientes, consultas, reservas y fotos,
// próximas reservas, últimas consultas y accesos rápidos.

// Componentes de React Native que usa la pantalla.
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
// Importa React y los hooks de efecto, memoria y estado.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
// Hook que da los márgenes seguros de la pantalla (notch, barra inferior).
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Hook para navegar entre pantallas.
import { useFocusEffect, useRouter } from 'expo-router';
// Funciones de Firebase para leer datos en tiempo real.
import { ref, onValue, off } from 'firebase/database';
// Instancia de la base de datos.
import { database } from '../../firebaseConfig';
// Función para listar los archivos de Supabase.
import { listarArchivos } from '../../lib/multimedia-storage';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';

// Tipo con los nombres de iconos válidos de Ionicons.
type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Tipos de datos que se leen de Firebase.
interface Paciente {
  id: string;
  nombre: string;
  especie: string;
}

interface Consulta {
  id: string;
  nombreMascota: string;
  motivoConsulta: string;
  fecha: string;
  timestamp: number;
}

interface Reserva {
  id: string;
  mascota: string;
  dueno: string;
  fecha: string;
  hora: string;
  servicio: string;
}

// Convierte la fecha "dd/mm/aaaa" y la hora "hh:mm" de una reserva en un objeto Date.
const parseFechaReserva = (fecha: string, hora: string): Date | null => {
  // Separa la fecha por "/" y convierte cada parte en número.
  const [dia, mes, anio] = (fecha || '').split('/').map(Number);
  // Si falta alguna parte, la fecha no es válida.
  if (!dia || !mes || !anio) return null;
  // Separa la hora por ":" (si no hay hora usa 00:00).
  const [hh, mm] = (hora || '00:00').split(':').map(Number);
  // Crea la fecha (los meses en JavaScript empiezan en 0).
  return new Date(anio, mes - 1, dia, hh || 0, mm || 0);
};

// Tarjeta con un icono, un número y una etiqueta (por ejemplo "Pacientes: 5").
function StatCard({
  icon,
  color,
  label,
  value,
  onPress,
}: {
  icon: IconName;
  color: string;
  label: string;
  value: number;
  onPress: () => void;
}) {
  return (
    // Tarjeta que se puede tocar.
    <TouchableOpacity style={styles.statCard} onPress={onPress} activeOpacity={0.85}>
      {/* Círculo del icono con el color en transparencia. */}
      <View style={[styles.statIcon, { backgroundColor: `${color}1f` }]}>
        {/* Icono de la tarjeta. */}
        <Ionicons name={icon} size={20} color={color} />
      </View>
      {/* Número grande. */}
      <Text style={styles.statValue}>{value}</Text>
      {/* Etiqueta debajo del número. */}
      <Text style={styles.statLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

// Componente de la pantalla de inicio.
export default function Index() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;

  // Datos que se muestran en el panel.
  // Lista de pacientes.
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  // Lista de consultas.
  const [consultas, setConsultas] = useState<Consulta[]>([]);
  // Lista de reservas.
  const [reservas, setReservas] = useState<Reserva[]>([]);
  // Cantidad de archivos.
  const [fotosCount, setFotosCount] = useState(0);
  // true mientras cargan los datos.
  const [cargando, setCargando] = useState(true);

  // Escucha los pacientes de la cuenta en Firebase.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/pacientes".
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
    // Se ejecuta cada vez que cambian los pacientes.
    onValue(pacientesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos, los convierte en lista.
      if (data) {
        const lista: Paciente[] = Object.keys(data).map((key) => ({
          id: key,
          nombre: data[key].nombre || 'Sin nombre',
          especie: data[key].especie || '',
        }));
        // Ordena alfabéticamente por nombre.
        lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
        // Guarda la lista en el estado.
        setPacientes(lista);
      } else {
        // Si no hay datos, la lista queda vacía.
        setPacientes([]);
      }
      // Termina la carga.
      setCargando(false);
    });

    return () => {
      // Al salir de la pantalla deja de escuchar.
      off(pacientesRef);
    };
  }, [cuenta]);

  // Escucha las consultas de la cuenta en Firebase.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/consultas".
    const consultasRef = ref(database, rutaCuenta(cuenta, 'consultas'));
    // Se ejecuta cada vez que cambian las consultas.
    onValue(consultasRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      if (data) {
        // Convierte cada consulta en un objeto con sus campos.
        const lista: Consulta[] = Object.keys(data).map((key) => ({
          id: key,
          nombreMascota: data[key].nombreMascota || 'Sin nombre',
          motivoConsulta: data[key].motivoConsulta || '',
          fecha: data[key].fecha || '',
          timestamp: data[key].timestamp || 0,
        }));
        // Guarda la lista en el estado.
        setConsultas(lista);
      } else {
        // Si no hay datos, la lista queda vacía.
        setConsultas([]);
      }
    });

    return () => {
      // Al salir de la pantalla deja de escuchar.
      off(consultasRef);
    };
  }, [cuenta]);

  // Escucha las reservas de la cuenta en Firebase.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/reservas".
    const reservasRef = ref(database, rutaCuenta(cuenta, 'reservas'));
    // Se ejecuta cada vez que cambian las reservas.
    onValue(reservasRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      if (data) {
        // Convierte cada reserva en un objeto (acepta "dueño" o "dueno").
        const lista: Reserva[] = Object.keys(data).map((key) => ({
          id: key,
          mascota: data[key].mascota || 'Sin nombre',
          dueno: data[key]['dueño'] || data[key].dueno || '',
          fecha: data[key].fecha || '',
          hora: data[key].hora || '',
          servicio: data[key].servicio || '',
        }));
        // Guarda la lista en el estado.
        setReservas(lista);
      } else {
        // Si no hay datos, la lista queda vacía.
        setReservas([]);
      }
    });

    return () => {
      // Al salir de la pantalla deja de escuchar.
      off(reservasRef);
    };
  }, [cuenta]);

  // Cuenta cuántos archivos hay guardados en Supabase.
  // Se recalcula cada vez que se vuelve a esta pantalla, para incluir las fotos recién subidas.
  useFocusEffect(
    useCallback(() => {
      // Marca para no actualizar el estado si se sale de la pantalla.
      let activo = true;
      const cargarFotos = async () => {
        try {
          // Pide la lista de todos los archivos.
          const lista = await listarArchivos('', 0);
          // Guarda la cantidad.
          if (activo) setFotosCount(lista.length);
        } catch (error) {
          // Si hay error, lo muestra en consola y deja 0.
          console.error('Error al contar las fotos:', error);
          if (activo) setFotosCount(0);
        }
      };
      // Ejecuta la carga.
      cargarFotos();
      return () => {
        // Al salir de la pantalla marca como inactivo.
        activo = false;
      };
      // cuenta: vuelve a contar si cambia la sesión.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cuenta])
  );

  // Saludo según la hora del día y fecha actual en texto.
  // Hora actual (0 a 23).
  const hora = new Date().getHours();
  // Elige el saludo según la hora.
  const saludo = hora < 12 ? 'Buenos días' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  // Fecha de hoy en español, por ejemplo "lunes, 16 de noviembre".
  const hoy = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  // Las 3 reservas más cercanas desde hoy en adelante.
  const proximas = useMemo(() => {
    // Fecha de hoy a las 00:00.
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    // Toma las reservas,
    return reservas
      // les agrega la fecha completa,
      .map((r) => ({ ...r, inicio: parseFechaReserva(r.fecha, r.hora) }))
      // deja solo las que son de hoy en adelante,
      .filter((r) => r.inicio !== null && r.inicio.getTime() >= inicioHoy.getTime())
      // las ordena de la más cercana a la más lejana
      .sort((a, b) => a.inicio!.getTime() - b.inicio!.getTime())
      // y se queda con las 3 primeras.
      .slice(0, 3);
  }, [reservas]);

  // Las 4 consultas más recientes.
  const ultimasConsultas = useMemo(
    // Copia las consultas, las ordena de la más nueva a la más vieja y toma 4.
    () => [...consultas].sort((a, b) => b.timestamp - a.timestamp).slice(0, 4),
    [consultas]
  );

  // Pantalla de carga mientras llegan los datos.
  if (cargando) {
    return (
      // Contenedor centrado.
      <View style={[styles.container, styles.centered]}>
        {/* Círculo de carga. */}
        <ActivityIndicator size="large" color="#570707" />
        {/* Texto de carga. */}
        <Text style={styles.loadingText}>Cargando panel...</Text>
      </View>
    );
  }

  // Interfaz del panel.
  return (
    // Contenido desplazable.
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
      }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Cabecera con saludo, fecha y botón de nueva consulta */}
      {/* Cabecera de color. */}
      <View style={styles.hero}>
        {/* Círculos decorativos. */}
        <View style={styles.heroGlowOne} />
        <View style={styles.heroGlowTwo} />

        {/* Fila con textos y logo. */}
        <View style={styles.heroTopRow}>
          <View style={styles.heroTextWrap}>
            {/* Saludo según la hora. */}
            <Text style={styles.heroGreeting}>{saludo}</Text>
            {/* Título. */}
            <Text style={styles.heroTitle}>Panel de control</Text>
            {/* Fecha de hoy. */}
            <Text style={styles.heroDate}>{hoy}</Text>
          </View>
          {/* Logo con la letra "M". */}
          <View style={styles.heroLogo}>
            <Text style={styles.heroLogoText}>M</Text>
          </View>
        </View>

        {/* Botón que lleva a la pantalla de consulta. */}
        <TouchableOpacity
          style={styles.heroButton}
          onPress={() => router.push('/consulta')}
          activeOpacity={0.85}
        >
          {/* Icono de "+". */}
          <Ionicons name="add-circle-outline" size={18} color="#570707" />
          {/* Texto del botón. */}
          <Text style={styles.heroButtonText}>Nueva consulta</Text>
        </TouchableOpacity>
      </View>

      {/* Tarjetas con los totales; al tocarlas se va a cada sección */}
      {/* Cuadrícula de tarjetas. */}
      <View style={styles.statsGrid}>
        {/* Total de pacientes; lleva a Pacientes. */}
        <StatCard
          icon="paw-outline"
          color="#0dd9ef"
          label="Pacientes"
          value={pacientes.length}
          onPress={() => router.push('/pacientes')}
        />
        {/* Total de consultas; lleva a Consulta. */}
        <StatCard
          icon="document-text-outline"
          color="#bd1849"
          label="Consultas"
          value={consultas.length}
          onPress={() => router.push('/consulta')}
        />
        {/* Total de reservas; lleva a Reservas. */}
        <StatCard
          icon="calendar-outline"
          color="#570707"
          label="Reservas"
          value={reservas.length}
          onPress={() => router.push('/reservas')}
        />
        {/* Total de archivos; lleva a Multimedia. */}
        <StatCard
          icon="images-outline"
          color="#f5a623"
          label="Fotos"
          value={fotosCount}
          onPress={() => router.push('/multimedia')}
        />
      </View>

      {/* Sección de próximas reservas */}
      {/* Título de la sección con enlace "Ver todas". */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitleInline}>Próximas reservas</Text>
        <TouchableOpacity onPress={() => router.push('/reservas')} activeOpacity={0.7}>
          <Text style={styles.sectionLink}>Ver todas</Text>
        </TouchableOpacity>
      </View>

      {/* Si no hay reservas próximas muestra un aviso; si hay, muestra cada una. */}
      {proximas.length === 0 ? (
        // Tarjeta de aviso vacío.
        <View style={styles.emptyCard}>
          <Ionicons name="calendar-clear-outline" size={22} color="#000000" />
          <Text style={styles.emptyCardText}>No hay reservas próximas</Text>
        </View>
      ) : (
        // Recorre las próximas reservas.
        proximas.map((r) => (
          // Tarjeta de la reserva; al tocarla va a Reservas.
          <TouchableOpacity
            key={r.id}
            style={styles.reservaCard}
            onPress={() => router.push('/reservas')}
            activeOpacity={0.85}
          >
            {/* Icono de calendario. */}
            <View style={styles.reservaIcon}>
              <Ionicons name="calendar-outline" size={20} color="#570707" />
            </View>
            {/* Datos de la reserva. */}
            <View style={styles.reservaInfo}>
              {/* Nombre de la mascota. */}
              <Text style={styles.reservaMascota}>{r.mascota}</Text>
              {/* Fecha, hora y servicio. */}
              <Text style={styles.reservaDetalle}>
                {r.fecha} · {r.hora}
                {r.servicio ? ` · ${r.servicio}` : ''}
              </Text>
              {/* Dueño (solo si existe). */}
              {r.dueno ? <Text style={styles.reservaDueno}>Dueño: {r.dueno}</Text> : null}
            </View>
            {/* Flecha a la derecha. */}
            <Ionicons name="chevron-forward" size={18} color="#000000" />
          </TouchableOpacity>
        ))
      )}

      {/* Sección de últimas consultas: al tocar una se abre el historial de la mascota */}
      {/* Título de la sección con enlace "Ver pacientes". */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitleInline}>�sltimas consultas</Text>
        <TouchableOpacity onPress={() => router.push('/pacientes')} activeOpacity={0.7}>
          <Text style={styles.sectionLink}>Ver pacientes</Text>
        </TouchableOpacity>
      </View>

      {/* Si no hay consultas muestra un aviso; si hay, muestra cada una. */}
      {ultimasConsultas.length === 0 ? (
        // Tarjeta de aviso vacío.
        <View style={styles.emptyCard}>
          <Ionicons name="document-text-outline" size={22} color="#000000" />
          <Text style={styles.emptyCardText}>Aún no hay consultas registradas</Text>
        </View>
      ) : (
        // Recorre las últimas consultas.
        ultimasConsultas.map((c) => (
          // Tarjeta de la consulta; al tocarla abre el historial de la mascota.
          <TouchableOpacity
            key={c.id}
            style={styles.consultaCard}
            onPress={() =>
              router.push({
                pathname: '/historial',
                params: { nombre: c.nombreMascota },
              })
            }
            activeOpacity={0.85}
          >
            {/* Círculo con huella. */}
            <View style={styles.consultaAvatar}>
              <Ionicons name="paw" size={18} color="#fff" />
            </View>
            {/* Nombre de la mascota y motivo (una sola línea). */}
            <View style={styles.consultaInfo}>
              <Text style={styles.consultaMascota}>{c.nombreMascota}</Text>
              <Text style={styles.consultaMotivo} numberOfLines={1}>
                {c.motivoConsulta || 'Consulta sin motivo registrado'}
              </Text>
            </View>
            {/* Fecha de la consulta y flecha. */}
            <View style={styles.consultaFechaWrap}>
              <Text style={styles.consultaFecha}>{c.fecha || 'Sin fecha'}</Text>
              <Ionicons name="chevron-forward" size={16} color="#000000" />
            </View>
          </TouchableOpacity>
        ))
      )}

      {/* Accesos rápidos a las secciones principales */}
      {/* Título de la sección. */}
      <Text style={styles.sectionTitle}>Accesos rápidos</Text>
      {/* Cuadrícula de accesos. */}
      <View style={styles.quickGrid}>
        {/* Acceso a Consulta. */}
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/consulta')}
          activeOpacity={0.85}
        >
          <Ionicons name="create-outline" size={22} color="#bd1849" />
          <Text style={styles.quickText}>Consulta</Text>
        </TouchableOpacity>
        {/* Acceso a Pacientes. */}
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/pacientes')}
          activeOpacity={0.85}
        >
          <Ionicons name="people-outline" size={22} color="#0dd9ef" />
          <Text style={styles.quickText}>Pacientes</Text>
        </TouchableOpacity>
        {/* Acceso a Reservas. */}
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/reservas')}
          activeOpacity={0.85}
        >
          <Ionicons name="calendar-outline" size={22} color="#570707" />
          <Text style={styles.quickText}>Reservas</Text>
        </TouchableOpacity>
        {/* Acceso a Multimedia. */}
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/multimedia')}
          activeOpacity={0.85}
        >
          <Ionicons name="images-outline" size={22} color="#f5a623" />
          <Text style={styles.quickText}>Multimedia</Text>
        </TouchableOpacity>
      </View>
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
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#5e5d62',
  },
  content: {
    paddingHorizontal: 20,
  },
  hero: {
    backgroundColor: '#570707',
    borderRadius: 24,
    padding: 22,
    overflow: 'hidden',
    shadowColor: '#570707',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 8,
  },
  heroGlowOne: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(13, 217, 239, 0.22)',
    top: -70,
    right: -50,
  },
  heroGlowTwo: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    bottom: -60,
    left: -30,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroTextWrap: {
    flex: 1,
  },
  heroGreeting: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 4,
  },
  heroDate: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.68)',
    marginTop: 6,
    textTransform: 'capitalize',
  },
  heroLogo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLogoText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
  },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 20,
  },
  heroButtonText: {
    color: '#570707',
    fontWeight: '700',
    fontSize: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 18,
    rowGap: 12,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1f2937',
  },
  statLabel: {
    fontSize: 13,
    color: '#7a808c',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1f2937',
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitleInline: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1f2937',
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#bd1849',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
  },
  emptyCardText: {
    fontSize: 14,
    color: '#9aa0ab',
  },
  reservaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  reservaIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#f2e9ea',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reservaInfo: {
    flex: 1,
  },
  reservaMascota: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
  },
  reservaDetalle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 3,
  },
  reservaDueno: {
    fontSize: 12,
    color: '#9aa0ab',
    marginTop: 2,
  },
  consultaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  consultaAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0dd9ef',
    alignItems: 'center',
    justifyContent: 'center',
  },
  consultaInfo: {
    flex: 1,
  },
  consultaMascota: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
  },
  consultaMotivo: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 3,
  },
  consultaFechaWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  consultaFecha: {
    fontSize: 12,
    color: '#9aa0ab',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  quickItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  quickText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3b4250',
  },
});
