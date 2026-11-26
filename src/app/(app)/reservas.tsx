// Pantalla de reservas: crea citas para las mascotas, las lista y permite eliminarlas.
// Incluye un calendario propio para elegir la fecha y un autocompletado de pacientes.

// Componentes de React Native que usa la pantalla.
import { View, Text, TextInput, ScrollView, StyleSheet, Alert, FlatList, TouchableOpacity, Modal } from 'react-native';
// Importa React y los hooks de estado, efecto y memoria.
import React, {useState, useEffect, useMemo} from 'react';
// Botón y elementos de lista de react-native-paper.
import { Button, List } from 'react-native-paper';
// Hook que da los márgenes seguros de la pantalla.
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Funciones de Firebase para leer datos en tiempo real.
import { ref, onValue, off } from 'firebase/database';
// Función para mostrar una notificación local.
import { scheduleLocalNotification } from '@/hooks/useNotifications';
// Instancia de la base de datos.
import database from '../../firebaseConfig';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';
// Funciones para agregar y borrar con soporte sin conexión.
import { queuedPush, queuedRemove } from '../../lib/offline-queue';

// Datos de una reserva.
interface Reserva {
  // Id de la reserva en Firebase.
  id: string;
  // Nombre de la mascota.
  mascota: string;
  // Nombre del dueño.
  dueño: string;
  // Fecha (dd/mm/aaaa).
  fecha: string;
  // Hora (hh:mm).
  hora: string;
  // Servicio (consulta, vacunación...).
  servicio: string;
}

// Datos de un paciente que se puede elegir para la reserva.
interface PacienteReserva {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
  dueno?: string;
}

// Componente de la pantalla de reservas.
export default function Reservas() {
  // Campos del formulario de reserva.
  // Nombre de la mascota escrito.
  const [nombreMascota, setNombreMascota] = useState("");
  // Nombre del dueño escrito.
  const [nombreDueno, setNombreDueno] = useState("");
  // Fecha elegida.
  const [fecha, setFecha] = useState("");
  // Hora escrita.
  const [hora, setHora] = useState("");
  // Servicio escrito.
  const [servicio, setServicio] = useState("");
  // Estado del calendario (modal y fecha mostrada).
  // Si la ventana del calendario está abierta.
  const [mostrarModalFecha, setMostrarModalFecha] = useState(false);
  // Fecha que muestra el calendario.
  const [fechaActual, setFechaActual] = useState(new Date());
  // Reservas y pacientes cargados desde Firebase.
  // Lista de reservas.
  const [reservas, setReservas] = useState<Reserva[]>([]);
  // true mientras se cargan las reservas.
  const [cargando, setCargando] = useState(true);
  // Lista de pacientes.
  const [pacientes, setPacientes] = useState<PacienteReserva[]>([]);
  // Si la ventana de autocompletar está abierta.
  const [modalAutocompletar, setModalAutocompletar] = useState(false);
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;

  // Devuelve el nombre del mes a partir de su número (0 = Enero).
  const getMesNombre = (mes: number) => {
    // Lista con los nombres de los meses.
    const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    // Devuelve el mes que corresponde al número.
    return meses[mes];
  };

  // Da formato dd/mm/aaaa a una fecha.
  const formatFecha = (fecha: Date) => {
    // Día con dos dígitos.
    const d = String(fecha.getDate()).padStart(2, '0');
    // Mes con dos dígitos (los meses empiezan en 0, por eso +1).
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    // Año.
    const y = fecha.getFullYear();
    // Une todo como dd/mm/aaaa.
    return `${d}/${m}/${y}`;
  };

  // Selecciona un día del calendario.
  const seleccionarDia = (dia: number) => {
    // Crea la fecha con el día tocado, en el mes y año que muestra el calendario.
    const nueva = new Date(fechaActual.getFullYear(), fechaActual.getMonth(), dia);
    // Actualiza la fecha del calendario.
    setFechaActual(nueva);
    // Guarda la fecha formateada en el formulario.
    setFecha(formatFecha(nueva));
  };

  // Cambia el mes que se muestra en el calendario.
  const cambiarMes = (incremento: number) => {
    // Primer día del mes anterior o siguiente.
    const nueva = new Date(fechaActual.getFullYear(), fechaActual.getMonth() + incremento, 1);
    // Actualiza la fecha del calendario.
    setFechaActual(nueva);
  };

  // Confirma la fecha elegida y cierra el calendario.
  const confirmarFecha = () => {
    // Guarda la fecha formateada en el formulario.
    setFecha(formatFecha(fechaActual));
    // Cierra el calendario.
    setMostrarModalFecha(false);
  };

  // Escucha en tiempo real las reservas y los pacientes de la cuenta.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/reservas".
    const reservasRef = ref(database, rutaCuenta(cuenta, 'reservas'));
    // Se ejecuta cada vez que cambian las reservas.
    onValue(reservasRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos, los convierte en lista.
      if (data) {
        const listaReservas: Reserva[] = Object.keys(data).map((key) => ({
          id: key,
          mascota: data[key].mascota || '',
          dueño: data[key].dueño || '',
          fecha: data[key].fecha || '',
          hora: data[key].hora || '',
          servicio: data[key].servicio || '',
        }));
        // Guarda la lista en el estado.
        setReservas(listaReservas);
      } else {
        // Si no hay datos, la lista queda vacía.
        setReservas([]);
      }
      // Termina la carga.
      setCargando(false);
    });

    // Referencia a "usuarios/<uid>/pacientes".
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
    // Se ejecuta cada vez que cambian los pacientes.
    onValue(pacientesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos, los convierte en lista.
      if (data) {
        const lista: PacienteReserva[] = Object.keys(data).map((key) => ({
          id: key,
          nombre: data[key].nombre || '',
          especie: data[key].especie || '',
          raza: data[key].raza || '',
          color: data[key].color || '',
          edad: data[key].edad || 0,
        }));
        // Guarda la lista en el estado.
        setPacientes(lista);
      } else {
        // Si no hay datos, la lista queda vacía.
        setPacientes([]);
      }
    });

    // Al salir de la pantalla se deja de escuchar Firebase.
    return () => {
      // Deja de escuchar las reservas.
      off(reservasRef);
      // Deja de escuchar los pacientes.
      off(pacientesRef);
    };
  }, [cuenta]);

  // Abre la ventana para elegir un paciente.
  const abrirAutocompletar = () => {
    // Abre la ventana de autocompletar.
    setModalAutocompletar(true);
  };

  // Lista de pacientes para autocompletar: une los pacientes registrados
  // y las mascotas de reservas anteriores, sin repetir nombres.
  const pacientesDisponibles = useMemo(() => {
    // Mapa nombre -> paciente, para no repetir.
    const mapa = new Map<string, PacienteReserva>();
    // Agrega cada paciente usando su nombre en minúsculas como clave.
    pacientes.forEach((p) => {
      const clave = p.nombre.trim().toLowerCase();
      if (clave) mapa.set(clave, { ...p });
    });
    // Recorre las reservas.
    reservas.forEach((r) => {
      // Nombre de la mascota en minúsculas.
      const clave = r.mascota.trim().toLowerCase();
      // Si no tiene nombre, la salta.
      if (!clave) return;
      // Busca si ya existe en el mapa.
      const existente = mapa.get(clave);
      // Si ya existe y no tiene dueño, le copia el dueño de la reserva.
      if (existente) {
        if (!existente.dueno && r.dueño) existente.dueno = r.dueño;
      } else {
        // Si no existe, la agrega como paciente nuevo con los datos de la reserva.
        mapa.set(clave, {
          id: `reserva-${clave}`,
          nombre: r.mascota,
          especie: '',
          raza: '',
          color: '',
          edad: 0,
          dueno: r.dueño,
        });
      }
    });
    // Devuelve el mapa como lista.
    return Array.from(mapa.values());
  // Se recalcula solo cuando cambian pacientes o reservas.
  }, [pacientes, reservas]);

  // Rellena el formulario con el paciente elegido.
  const seleccionarPaciente = (paciente: PacienteReserva) => {
    // Pone el nombre de la mascota.
    setNombreMascota(paciente.nombre);
    // Si tiene dueño, pone también el dueño.
    if (paciente.dueno) setNombreDueno(paciente.dueno);
    // Cierra la ventana.
    setModalAutocompletar(false);
  };

  // Valida y guarda la reserva (sin conexión queda pendiente) y muestra una notificación.
  const crearReserva = async () => {
    // Si falta mascota, fecha u hora, muestra un aviso y no guarda.
    if (!nombreMascota || !fecha || !hora) {
      Alert.alert("Campos requeridos", "Debe ingresar nombre de mascota, fecha y hora.");
      return;
    }

    try {
      // Agrega la reserva en "usuarios/<uid>/reservas" con id automático.
      const result = await queuedPush(cuenta ?? 'anonimo', rutaCuenta(cuenta, 'reservas'), {
        mascota: nombreMascota,
        // Si no hay dueño guarda "No especificado".
        dueño: nombreDueno.trim() || 'No especificado',
        fecha,
        hora,
        servicio,
        // Fecha de creación.
        timestamp: Date.now(),
      });

      // Limpia el formulario.
      // Vacía cada campo.
      setNombreMascota("");
      setNombreDueno("");
      setFecha("");
      setHora("");
      setServicio("");
      setModalAutocompletar(false);

      // Muestra una notificación a los 5 segundos (distinta si quedó sin conexión).
      await scheduleLocalNotification(
        result.queued ? "Reserva guardada sin conexión" : "Reserva creada",
        result.queued
          ? `Cita para ${nombreMascota} se sincronizará al reconectar`
          : `Cita para ${nombreMascota} el ${fecha} a las ${hora}`,
        5
      );
    } catch (error) {
      // Si falla, lo muestra en consola y avisa al usuario.
      console.error('Error al crear reserva:', error);
      Alert.alert("Error", "No se pudo crear la reserva.");
    }
  };

  // Elimina una reserva.
  const eliminarReserva = async (id: string) => {
    try {
      // Borra la reserva en "usuarios/<uid>/reservas/<id>".
      await queuedRemove(cuenta ?? 'anonimo', rutaCuenta(cuenta, `reservas/${id}`));
    } catch (error) {
      // Si falla, lo muestra en consola y avisa al usuario.
      console.error('Error al eliminar reserva:', error);
      Alert.alert("Error", "No se pudo eliminar la reserva.");
    }
  };

  // Elemento de la lista de pacientes en la ventana de autocompletar.
  const renderPacienteItem = ({ item }: { item: PacienteReserva }) => (
    // Al tocar el paciente, lo selecciona.
    <TouchableOpacity style={styles.pacienteItem} onPress={() => seleccionarPaciente(item)}>
      {/* Nombre del paciente. */}
      <Text style={styles.pacienteItemNombre}>�Y�� {item.nombre}</Text>
      {/* Especie y raza (o un texto si no hay). */}
      <Text style={styles.pacienteItemInfo}>
        {[item.especie, item.raza].filter(Boolean).join(' - ') || 'Sin datos de especie/raza'}
      </Text>
      {/* Color y edad, solo si alguno existe. */}
      {(item.color || item.edad > 0) && (
        <Text style={styles.pacienteItemInfo}>
          {item.color ? `Color: ${item.color}` : ''}{item.color && item.edad > 0 ? ' | ' : ''}{item.edad > 0 ? `Edad: ${item.edad} años` : ''}
        </Text>
      )}
      {/* Dueño, solo si existe. */}
      {item.dueno ? <Text style={styles.pacienteItemInfo}>Dueño: {item.dueno}</Text> : null}
    </TouchableOpacity>
  );

  // Interfaz de la pantalla.
  return (
    // Contenedor principal.
    <View style={styles.container}>
      {/* Contenido desplazable. */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.content, {
          paddingTop: insets.top + 70,
          paddingBottom: 80 + insets.bottom,
        }]}
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
      >
        {/* Título. */}
        <Text style={styles.title}>Crear Reserva</Text>

        {/* Nombre de la mascota con botón de autocompletar */}
        {/* Fila con el campo y el botón. */}
        <View style={styles.autocompleteRow}>
          {/* Campo del nombre de la mascota. */}
          <TextInput
            style={styles.inputAutocomplete}
            placeholder="Nombre de la mascota"
            value={nombreMascota}
            onChangeText={setNombreMascota}
          />
          {/* Botón que abre la ventana de autocompletar. */}
          <Button mode="contained" onPress={abrirAutocompletar} style={styles.botonAutocompletar}>
            Autocompletar
          </Button>
        </View>

        {/* Campo del nombre del dueño. */}
        <TextInput
          style={styles.input}
          placeholder="Nombre del dueño"
          value={nombreDueno}
          onChangeText={setNombreDueno}
        />

        {/* Campo de fecha: al tocarlo se abre el calendario */}
        {/* Botón con apariencia de campo; al tocarlo abre el calendario. */}
        <TouchableOpacity style={[styles.input, styles.fechaInput]} onPress={() => setMostrarModalFecha(true)}>
          {/* Muestra la fecha elegida o un texto de ejemplo. */}
          <Text style={fecha ? styles.fechaText : styles.fechaPlaceholder}>
            {fecha || "Fecha (dd/mm/aaaa)"}
          </Text>
        </TouchableOpacity>

        {/* Campo de la hora. */}
        <TextInput
          style={styles.input}
          placeholder="Hora (hh:mm)"
          value={hora}
          onChangeText={setHora}
        />
        {/* Campo del servicio. */}
        <TextInput
          style={styles.input}
          placeholder="Servicio (ej: Consulta, Vacunación)"
          value={servicio}
          onChangeText={setServicio}
        />

        {/* Botón para crear la reserva */}
        {/* Botón que llama a crearReserva. */}
        <Button
          mode="contained"
          icon="calendar-plus"
          onPress={crearReserva}
          style={styles.boton}
        >
          Reservar
        </Button>

        {/* Lista de reservas existentes */}
        {/* Subtítulo. */}
        <Text style={styles.subtitle}>Mis Reservas</Text>
        {/* Muestra "Cargando...", un aviso si no hay reservas, o la lista. */}
        {cargando ? (
          <Text style={styles.noReservas}>Cargando...</Text>
        ) : reservas.length === 0 ? (
          <Text style={styles.noReservas}>No hay reservas aún</Text>
        ) : (
          // Recorre cada reserva.
          reservas.map((r) => (
            // Tarjeta de la reserva.
            <View key={r.id} style={styles.reservaItem}>
              {/* Fila con mascota, dueño, fecha, hora y servicio, con icono de calendario. */}
              <List.Item
                title={r.mascota}
                description={`Dueño: ${r.dueño} | ${r.fecha} ${r.hora} | ${r.servicio}`}
                left={() => <List.Icon icon="calendar" />}
              />
              {/* Botón rojo para eliminar la reserva. */}
              <Button
                mode="contained"
                icon="delete"
                onPress={() => eliminarReserva(r.id)}
                style={styles.botonEliminar}
                buttonColor="#ff4444"
              >
                Eliminar
              </Button>
            </View>
          ))
        )}
      </ScrollView>

      {/* Ventana para elegir un paciente (autocompletar) */}
      {/* Ventana que ocupa toda la pantalla, aparece deslizándose. */}
      <Modal
        // Visible si modalAutocompletar es true.
        visible={modalAutocompletar}
        animationType="slide"
        transparent={false}
        // Al presionar "atrás" en Android, la cierra.
        onRequestClose={() => setModalAutocompletar(false)}
      >
        {/* Contenido de la ventana. */}
        <View style={styles.modalContainer}>
          {/* Encabezado con título y botón de cerrar. */}
          <View style={styles.modalHeader}>
            {/* Título. */}
            <Text style={styles.modalTitle}>Seleccionar Paciente</Text>
            {/* Botón que cierra la ventana. */}
            <Button mode="contained" onPress={() => setModalAutocompletar(false)} style={styles.modalClose}>
              Cerrar
            </Button>
          </View>
          {/* Si no hay pacientes muestra un aviso; si hay, muestra la lista. */}
          {pacientesDisponibles.length === 0 ? (
            // Aviso de lista vacía.
            <Text style={styles.modalEmpty}>No hay pacientes registrados. Crea uno primero.</Text>
          ) : (
            // Lista de pacientes para elegir.
            <FlatList
              data={pacientesDisponibles}
              keyExtractor={(item) => item.id}
              renderItem={renderPacienteItem}
              style={styles.modalList}
            />
          )}
        </View>
      </Modal>

      {/* Ventana con el calendario para elegir la fecha */}
      {/* Ventana transparente con el calendario. */}
      <Modal
        // Visible si mostrarModalFecha es true.
        visible={mostrarModalFecha}
        transparent={true}
        animationType="slide"
        // Al presionar "atrás" en Android, la cierra.
        onRequestClose={() => setMostrarModalFecha(false)}
      >
        {/* Fondo oscuro detrás del calendario. */}
        <View style={styles.fechaModalOverlay}>
          {/* Caja blanca del calendario. */}
          <View style={styles.fechaModalContent}>
            {/* Encabezado con título y botón de cerrar. */}
            <View style={styles.fechaModalHeader}>
              {/* Título. */}
              <Text style={styles.fechaModalTitle}>Seleccionar Fecha</Text>
              {/* Botón que cierra el calendario. */}
              <TouchableOpacity onPress={() => setMostrarModalFecha(false)}>
                <Text style={styles.fechaModalClose}>�o.</Text>
              </TouchableOpacity>
            </View>

            {/* Navegación entre meses */}
            <View style={styles.fechaNavRow}>
              {/* Botón para ir al mes anterior. */}
              <TouchableOpacity onPress={() => cambiarMes(-1)}>
                <Text style={styles.fechaNavBtn}>�-?</Text>
              </TouchableOpacity>
              {/* Nombre del mes y año que se muestra. */}
              <Text style={styles.fechaMesTitulo}>
                {getMesNombre(fechaActual.getMonth())} {fechaActual.getFullYear()}
              </Text>
              {/* Botón para ir al mes siguiente. */}
              <TouchableOpacity onPress={() => cambiarMes(1)}>
                <Text style={styles.fechaNavBtn}>�-�</Text>
              </TouchableOpacity>
            </View>

            {/* Nombres de los días de la semana */}
            {/* Fila con los días de la semana. */}
            <View style={styles.fechaSemana}>
              {/* Dibuja un texto por cada día. */}
              {["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"].map((d) => (
                // Nombre del día.
                <Text key={d} style={styles.fechaSemanaDia}>{d}</Text>
              ))}
            </View>

            {/* Cuadrícula de días. */}
            <View style={styles.fechaGrid}>
              {/* Espacios vacíos antes del primer día del mes */}
              {/* Crea tantos huecos como el día de la semana en que empieza el mes (0 = domingo). */}
              {Array.from({ length: new Date(fechaActual.getFullYear(), fechaActual.getMonth(), 1).getDay() }).map((_, i) => (
                // Hueco vacío.
                <View key={`empty-${i}`} style={styles.fechaEmpty} />
              ))}
              {/* Días del mes; se resalta el día de hoy y el seleccionado */}
              {/* Crea un botón por cada día del mes. */}
              {Array.from({ length: new Date(fechaActual.getFullYear(), fechaActual.getMonth() + 1, 0).getDate() }).map((_, i) => {
                // Número del día (i empieza en 0).
                const dia = i + 1;
                // true si este día es hoy.
                const esHoy = (() => {
                  const hoy = new Date();
                  return hoy.getDate() === dia &&
                         hoy.getMonth() === fechaActual.getMonth() &&
                         hoy.getFullYear() === fechaActual.getFullYear();
                })();
                // true si este día es la fecha seleccionada.
                const estaSeleccionado = formatFecha(fechaActual) === formatFecha(new Date(fechaActual.getFullYear(), fechaActual.getMonth(), dia));
                return (
                  // Botón del día.
                  <TouchableOpacity
                    // Clave única.
                    key={`dia-${dia}`}
                    // Estilo base y resaltado si es hoy o está seleccionado.
                    style={[
                      styles.fechaDia,
                      esHoy && styles.fechaDiaHoy,
                      estaSeleccionado && styles.fechaDiaSeleccionado,
                    ]}
                    // Al tocar, selecciona este día del mes.
                    onPress={() => seleccionarDia(dia)}
                  >
                    {/* Texto del día con el mismo resaltado. */}
                    <Text style={[
                      styles.fechaDiaTexto,
                      esHoy && styles.fechaDiaTextoHoy,
                      estaSeleccionado && styles.fechaDiaTextoSeleccionado,
                    ]}>
                      {dia}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Botón para confirmar la fecha */}
            {/* Botón que confirma la fecha y muestra cuál es. */}
            <Button mode="contained" onPress={confirmarFecha} style={styles.fechaModalBtn}>
              Confirmar: {formatFecha(fechaActual)}
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

// Estilos de la pantalla.
const styles = StyleSheet.create({
  // Transparente: el color de fondo lo pone el layout (botón de paleta).
  container: { flex: 1, backgroundColor: 'transparent' },
  scrollView: { flex: 1 },
  content: { paddingHorizontal: 20 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#5e5d62', marginBottom: 20 },
  subtitle: { fontSize: 18, fontWeight: 'bold', color: '#570707', marginTop: 20, marginBottom: 10, alignSelf: 'flex-start' },
  input: { width: '100%', borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 10, marginTop: 10, backgroundColor: '#fff', color: '#111827' },
  inputAutocomplete: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 10, padding: 10, backgroundColor: '#fff', color: '#111827' },
  botonAutocompletar: { backgroundColor: '#0dd9ef', paddingHorizontal: 15 },
  boton: { marginTop: 15, backgroundColor: '#570707', width: '100%' },
  reservaItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  botonEliminar: { marginTop: 0, backgroundColor: '#ff4444', paddingHorizontal: 8 },
  noReservas: { color: '#999', marginTop: 10 },
  autocompleteRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  fechaPlaceholder: { fontSize: 16, color: '#999', padding: 10 },
  fechaText: { fontSize: 16, color: '#333', padding: 10 },
  fechaInput: { cursor: 'pointer' },
  fechaModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fechaModalContent: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    elevation: 5,
  },
  fechaModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  fechaModalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  fechaModalClose: {
    fontSize: 22,
    color: '#999',
    padding: 5,
  },
  fechaNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  fechaNavBtn: {
    fontSize: 24,
    color: '#5e5d62',
    padding: 10,
  },
  fechaMesTitulo: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#570707',
  },
  fechaSemana: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  fechaSemanaDia: {
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
    width: 35,
  },
  fechaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 15,
  },
  fechaEmpty: {
    width: 35,
    height: 35,
  },
  fechaDia: {
    width: 35,
    height: 35,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
    margin: 2,
  },
  fechaDiaHoy: {
    borderWidth: 2,
    borderColor: '#0dd9ef',
  },
  fechaDiaSeleccionado: {
    backgroundColor: '#bd1849',
  },
  fechaDiaTexto: {
    fontSize: 14,
    color: '#333',
  },
  fechaDiaTextoHoy: {
    color: '#0dd9ef',
    fontWeight: 'bold',
  },
  fechaDiaTextoSeleccionado: {
    color: '#fff',
    fontWeight: 'bold',
  },
  fechaModalBtn: {
    marginTop: 10,
    backgroundColor: '#bd1849',
  },
  modalContainer: { flex: 1, backgroundColor: '#fafafa', paddingTop: 70, paddingHorizontal: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 },
  modalTitle: { fontSize: 22, fontWeight: 'bold', color: '#5e5d62' },
  modalClose: { backgroundColor: '#5e5d62', paddingHorizontal: 15 },
  modalLoading: { fontSize: 16, color: '#5e5d62', textAlign: 'center', marginTop: 20 },
  modalEmpty: { fontSize: 16, color: '#999', textAlign: 'center', marginTop: 20 },
  modalList: { flex: 1 },
  pacienteItem: { backgroundColor: '#fff', borderRadius: 10, padding: 15, marginBottom: 10, elevation: 2 },
  pacienteItemNombre: { fontSize: 18, fontWeight: 'bold', color: '#570707' },
  pacienteItemInfo: { fontSize: 14, color: '#5e5d62', marginTop: 3 },
});
