// Pantalla de consulta: formulario para registrar la ficha clínica de una mascota.
// Al guardar crea la consulta y además registra/actualiza el paciente.

// Componentes de React Native que usa la pantalla.
import { View, Text, TextInput, ScrollView, StyleSheet, Alert, FlatList, TouchableOpacity, Modal } from 'react-native';
// Importa React y los hooks de estado, efecto y memoria.
import React, {useState, useEffect, useMemo} from 'react';
// Botón de react-native-paper.
import { Button } from 'react-native-paper';
// Hook para navegar entre pantallas.
import { useRouter } from 'expo-router';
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
// Funciones para guardar con soporte sin conexión.
import { queuedPush, queuedSet } from '../../lib/offline-queue';
// Mapa Leaflet para elegir la dirección tocando un punto.
import LeafletMapPicker from '../../components/leaflet-map-picker';

// Datos de una consulta (ficha clínica).
interface ConsultaData {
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
}

// Paciente que se puede elegir con el botón "Autocompletar".
interface PacienteAuto {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
  dueno?: string;
}

// Reserva de la que se toman el nombre de la mascota y el dueño.
interface ReservaAuto {
  id: string;
  mascota: string;
  dueño: string;
}

// Componente de la pantalla de consulta.
export default function Consulta() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;
  // Valores de todos los campos del formulario.
  const [formData, setFormData] = useState({
    // Cada propiedad es un campo del formulario; todos empiezan vacíos.
    nombreMascota: "",
    especie: "",
    raza: "",
    color: "",
    edad: "",
    nombreDueno: "",
    telefono: "",
    direccion: "",
    fecha: "",
    peso: "",
    motivoConsulta: "",
    diagnostico: "",
    tratamiento: "",
  });
  // Pacientes y reservas para autocompletar, y estado de las ventanas y del calendario.
  // Lista de pacientes.
  const [pacientes, setPacientes] = useState<PacienteAuto[]>([]);
  // Lista de reservas.
  const [reservas, setReservas] = useState<ReservaAuto[]>([]);
  // Si la ventana de autocompletar está abierta.
  const [modalAutocompletar, setModalAutocompletar] = useState(false);
  // true mientras se cargan los datos.
  const [cargando, setCargando] = useState(true);
  // Si el calendario está abierto.
  const [mostrarCalendario, setMostrarCalendario] = useState(false);
  // Mes que muestra el calendario (empieza en el mes actual).
  const [mesCalendario, setMesCalendario] = useState(new Date().getMonth());
  // Año que muestra el calendario (empieza en el año actual).
  const [anoCalendario, setAnoCalendario] = useState(new Date().getFullYear());
  // Se desactiva el scroll mientras el dedo está sobre el mapa.
  const [scrollActivo, setScrollActivo] = useState(true);

  // Escucha en tiempo real los pacientes y reservas de la cuenta.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/pacientes".
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
    // Se ejecuta cada vez que cambian los pacientes.
    onValue(pacientesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos, los convierte en lista.
      if (data) {
        const lista: PacienteAuto[] = Object.keys(data).map((key) => ({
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
      // Termina la carga.
      setCargando(false);
    });

    // Referencia a "usuarios/<uid>/reservas".
    const reservasRef = ref(database, rutaCuenta(cuenta, 'reservas'));
    // Se ejecuta cada vez que cambian las reservas.
    onValue(reservasRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos, guarda solo el id, la mascota y el dueño.
      if (data) {
        const lista: ReservaAuto[] = Object.keys(data).map((key) => ({
          id: key,
          mascota: data[key].mascota || '',
          dueño: data[key].dueño || '',
        }));
        // Guarda la lista en el estado.
        setReservas(lista);
      } else {
        // Si no hay datos, la lista queda vacía.
        setReservas([]);
      }
    });

    // Al salir de la pantalla se deja de escuchar Firebase.
    return () => {
      // Deja de escuchar los pacientes.
      off(pacientesRef);
      // Deja de escuchar las reservas.
      off(reservasRef);
    };
  }, [cuenta]);

  // Actualiza un campo del formulario.
  const updateField = (field: string, value: string) => {
    // Copia el formulario y cambia solo el campo indicado.
    setFormData({ ...formData, [field]: value });
  };

  // Abre la ventana para elegir un paciente.
  const abrirAutocompletar = () => {
    // Abre la ventana de autocompletar.
    setModalAutocompletar(true);
  };

  // Lista para autocompletar: une pacientes registrados y mascotas de reservas, sin repetir.
  const pacientesDisponibles = useMemo(() => {
    // Mapa nombre -> paciente, para no repetir.
    const mapa = new Map<string, PacienteAuto>();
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

  // Rellena el formulario con los datos del paciente elegido.
  const seleccionarPaciente = (paciente: PacienteAuto) => {
    // Copia el formulario y reemplaza los datos de la mascota.
    setFormData({
      ...formData,
      nombreMascota: paciente.nombre,
      especie: paciente.especie,
      raza: paciente.raza,
      color: paciente.color,
      // La edad solo se pone si es mayor que 0.
      edad: paciente.edad > 0 ? String(paciente.edad) : '',
      // Si el paciente no tiene dueño, conserva el que ya estaba escrito.
      nombreDueno: paciente.dueno || formData.nombreDueno,
    });
    // Cierra la ventana.
    setModalAutocompletar(false);
  };

  // Muestra u oculta el calendario.
  const toggleCalendario = () => {
    // Invierte el valor: abierto o cerrado.
    setMostrarCalendario(!mostrarCalendario);
  };

  // Retrocede un mes en el calendario (si es enero pasa a diciembre del año anterior).
  const mesAnterior = () => {
    // Si es enero (0):
    if (mesCalendario === 0) {
      // pasa a diciembre (11)
      setMesCalendario(11);
      // del año anterior.
      setAnoCalendario(anoCalendario - 1);
    } else {
      // Si no, solo resta un mes.
      setMesCalendario(mesCalendario - 1);
    }
  };

  // Avanza un mes en el calendario (si es diciembre pasa a enero del año siguiente).
  const mesSiguiente = () => {
    // Si es diciembre (11):
    if (mesCalendario === 11) {
      // pasa a enero (0)
      setMesCalendario(0);
      // del año siguiente.
      setAnoCalendario(anoCalendario + 1);
    } else {
      // Si no, solo suma un mes.
      setMesCalendario(mesCalendario + 1);
    }
  };

  // Devuelve el nombre del mes a partir de su número.
  const obtenerNombreMes = (mes: number) => {
    // Lista con los nombres de los meses.
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    // Devuelve el mes que corresponde al número.
    return meses[mes];
  };

  // Genera los días del mes; los null son huecos antes del primer día.
  const generarDiasCalendario = () => {
    // Huecos antes del día 1. getDay() da 0 = domingo, pero el calendario empieza en lunes,
    // así que se convierte: lunes = 0, martes = 1, ..., domingo = 6.
    const primerDia = (new Date(anoCalendario, mesCalendario, 1).getDay() + 6) % 7;
    // Cantidad de días del mes (el día 0 del mes siguiente es el último de este).
    const diasEnMes = new Date(anoCalendario, mesCalendario + 1, 0).getDate();
    // Lista de días.
    const dias = [];
    // Agrega huecos vacíos antes del día 1.
    for (let i = 0; i < primerDia; i++) dias.push(null);
    // Agrega los números del 1 al último día.
    for (let i = 1; i <= diasEnMes; i++) dias.push(i);
    // Devuelve la lista.
    return dias;
  };

  // Guarda la fecha elegida en formato dd/mm/aaaa y cierra el calendario.
  const seleccionarDiaCalendario = (dia: number) => {
    // Arma la fecha con día y mes de dos dígitos, por ejemplo "05/03/2026".
    const fechaStr = `${String(dia).padStart(2, '0')}/${String(mesCalendario + 1).padStart(2, '0')}/${anoCalendario}`;
    // Guarda la fecha en el formulario.
    setFormData({ ...formData, fecha: fechaStr });
    // Cierra el calendario.
    setMostrarCalendario(false);
  };

  // Valida y guarda la consulta (sin conexión queda pendiente de sincronizar).
  const guardarConsulta = async () => {
    // Si falta el nombre de la mascota o del dueño, muestra un aviso y no guarda.
    if (!formData.nombreMascota || !formData.nombreDueno) {
      Alert.alert("Campos requeridos", "Debe ingresar el nombre de la mascota y el nombre del dueño.");
      return;
    }

    try {
      // Ruta "usuarios/<uid>/consultas".
      const consultasPath = rutaCuenta(cuenta, 'consultas');
      // Agrega la consulta con todos los campos y la fecha de creación.
      const result = await queuedPush(cuenta ?? 'anonimo', consultasPath, {
        ...formData,
        timestamp: Date.now(),
      });

      // Crea o actualiza el paciente usando su nombre como clave (sin caracteres inválidos).
      // Nombre del paciente sin espacios sobrantes.
      const nombrePaciente = formData.nombreMascota.trim();
      // Cambia los caracteres que Firebase no permite por "_".
      const clavePaciente = nombrePaciente.replace(/[.#$\[\]\/]/g, '_');
      // La edad se limita entre 0 y 50 años.
      const edadPaciente = Math.min(
        Math.max(parseInt(formData.edad, 10) || 0, 0),
        50
      );

      try {
        // Guarda el paciente en "usuarios/<uid>/pacientes/<nombre>".
        await queuedSet(cuenta ?? 'anonimo', rutaCuenta(cuenta, `pacientes/${clavePaciente}`), {
          nombre: nombrePaciente,
          // Si no hay especie guarda "No especificada".
          especie: formData.especie.trim() || 'No especificada',
          raza: formData.raza || '',
          color: formData.color || '',
          edad: edadPaciente,
        });
      } catch (pacienteError) {
        // Si falla, solo muestra una advertencia en la consola.
        console.warn('No se pudo sincronizar el paciente:', pacienteError);
      }

      // Notifica al usuario y lo lleva a la lista de pacientes.
      // Notificación a los 3 segundos (distinta si quedó sin conexión).
      await scheduleLocalNotification(
        result.queued ? "Consulta guardada sin conexión" : "Consulta guardada",
        result.queued
          ? `Ficha de ${formData.nombreMascota} se sincronizará al reconectar`
          : `Ficha de ${formData.nombreMascota} registrada correctamente`,
        3
      );
      // Va a la pantalla de pacientes.
      router.push("/pacientes");

      // Limpia el formulario.
      // Deja todos los campos vacíos.
      setFormData({
        nombreMascota: "",
        especie: "",
        raza: "",
        color: "",
        edad: "",
        nombreDueno: "",
        telefono: "",
        direccion: "",
        fecha: "",
        peso: "",
        motivoConsulta: "",
        diagnostico: "",
        tratamiento: "",
      });
    } catch (error) {
      // Si falla, lo muestra en consola y avisa al usuario.
      console.error('Error al guardar consulta:', error);
      Alert.alert("Error", "No se pudo guardar la consulta.");
    }
  };

  // Elemento de la lista de pacientes en la ventana de autocompletar.
  const renderPacienteItem = ({ item }: { item: PacienteAuto }) => (
    // Al tocar el paciente, lo selecciona.
    <TouchableOpacity
      style={styles.pacienteItem}
      onPress={() => seleccionarPaciente(item)}
    >
      {/* Nombre del paciente. */}
      <Text style={styles.pacienteItemNombre}>{item.nombre}</Text>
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

  // Mensaje mientras se cargan los datos.
  if (cargando) {
    return (
      // Contenedor centrado.
      <View style={[styles.container, styles.centered]}>
        {/* Texto de carga. */}
        <Text style={styles.loadingText}>Cargando consulta...</Text>
      </View>
    );
  }

  // Interfaz de la pantalla.
  return (
    // Contenedor principal.
    <View style={styles.container}>
      {/* Contenido desplazable. */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, {
          paddingTop: insets.top + 70,
          paddingBottom: 80 + insets.bottom,
        }]}
        showsVerticalScrollIndicator={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        scrollEnabled={scrollActivo}
      >
        {/* Título. */}
        <Text style={styles.title}>Consulta</Text>

        {/* Nombre de la mascota con botón de autocompletar */}
        {/* Fila con el campo y el botón. */}
        <View style={styles.autocompleteRow}>
          {/* Campo del nombre de la mascota. */}
          <TextInput
            style={styles.inputAutocomplete}
            placeholder="Nombre de la mascota"
            placeholderTextColor="#000000"
            value={formData.nombreMascota}
            onChangeText={(v) => updateField("nombreMascota", v)}
          />
          {/* Botón que abre la ventana de autocompletar. */}
          <Button mode="contained" onPress={abrirAutocompletar} style={styles.botonAutocompletar}>
            Autocompletar
          </Button>
        </View>

        {/* Datos de la mascota y del dueño */}
        {/* Campo de la especie. */}
        <TextInput
          style={styles.input2}
          placeholder="Especie"
          placeholderTextColor="#050505"
          value={formData.especie}
          onChangeText={(v) => updateField("especie", v)}
        />
        {/* Campo de la raza. */}
        <TextInput
          style={styles.input3}
          placeholder="Raza"
          placeholderTextColor="#000000"
          value={formData.raza}
          onChangeText={(v) => updateField("raza", v)}
        />
        {/* Campo del color. */}
        <TextInput
          style={styles.input4}
          placeholder="Color"
          placeholderTextColor="#050505"
          value={formData.color}
          onChangeText={(v) => updateField("color", v)}
        />
        {/* Campo de la edad (teclado numérico). */}
        <TextInput
          style={styles.input5}
          placeholder="Edad"
          placeholderTextColor="#000000"
          value={formData.edad}
          onChangeText={(v) => updateField("edad", v)}
          keyboardType="numeric"
        />
        {/* Campo del nombre del dueño. */}
        <TextInput
          style={styles.input6}
          placeholder="Nombre del dueño"
          placeholderTextColor="#000000"
          value={formData.nombreDueno}
          onChangeText={(v) => updateField("nombreDueno", v)}
        />
        {/* Campo del teléfono (teclado de teléfono). */}
        <TextInput
          style={styles.input7}
          placeholder="Teléfono"
          placeholderTextColor="#050505"
          value={formData.telefono}
          onChangeText={(v) => updateField("telefono", v)}
          keyboardType="phone-pad"
        />
        {/* Campo de la dirección. */}
        <TextInput
          style={styles.input8}
          placeholder="Dirección (calle, ciudad, país)"
          placeholderTextColor="#6b7280"
          value={formData.direccion}
          onChangeText={(v) => updateField("direccion", v)}
        />
        {/* Mapa: al tocar un punto, su dirección se escribe en el campo de arriba. */}
        <Text style={styles.mapaAyuda}>Toca el mapa para elegir la dirección</Text>
        <LeafletMapPicker
          onSelect={(direccion) => setFormData((prev) => ({ ...prev, direccion }))}
          onInteractionStart={() => setScrollActivo(false)}
          onInteractionEnd={() => setScrollActivo(true)}
        />
        {/* Botón que abre el calendario para elegir la fecha */}
        {/* Botón que abre o cierra el calendario. */}
        <TouchableOpacity style={styles.botonFecha} onPress={toggleCalendario}>
          {/* Muestra la fecha elegida o "Seleccionar fecha". */}
          <Text style={styles.botonFechaText}>📅 {formData.fecha ? formData.fecha : 'Seleccionar fecha'}</Text>
        </TouchableOpacity>
        {/* Datos clínicos: peso, motivo, diagnóstico y tratamiento */}
        {/* Campo del peso (teclado numérico). */}
        <TextInput
          style={styles.input10}
          placeholder="Peso"
          placeholderTextColor="#000000"
          value={formData.peso}
          onChangeText={(v) => updateField("peso", v)}
          keyboardType="numeric"
        />
        {/* Campo del motivo de la consulta. */}
        <TextInput
          style={styles.input11}
          placeholder="Motivo de la consulta"
          placeholderTextColor="#000000"
          value={formData.motivoConsulta}
          onChangeText={(v) => updateField("motivoConsulta", v)}
        />
        {/* Campo del diagnóstico. */}
        <TextInput
          style={styles.input12}
          placeholder="Diagnóstico"
          placeholderTextColor="#000000"
          value={formData.diagnostico}
          onChangeText={(v) => updateField("diagnostico", v)}
        />
        {/* Campo del tratamiento. */}
        <TextInput
          style={styles.input13}
          placeholder="Tratamiento"
          placeholderTextColor="#010101"
          value={formData.tratamiento}
          onChangeText={(v) => updateField("tratamiento", v)}
        />

        {/* Botones para ver pacientes y guardar la consulta */}
        {/* Botón que lleva a la pantalla de pacientes. */}
        <Button
          mode="contained"
          icon="paw"
          onPress={() => router.push("/pacientes")}
          style={styles.botonPaciente}
           textColor="#000000"
        >
          Ver Pacientes
        </Button> 
        {/* Botón que guarda la consulta. */}
        <Button
          mode="contained"
          icon="content-save"
          onPress={guardarConsulta}
          style={styles.botonGuardar}
          textColor="#000000"
        >
          Guardar Consulta
        </Button>
      </ScrollView>

      {/* Ventana con el calendario */}
      {/* Ventana transparente que aparece deslizándose. */}
      <Modal
        // Visible si mostrarCalendario es true.
        visible={mostrarCalendario}
        animationType="slide"
        transparent={true}
        // Al presionar "atrás" en Android, la cierra.
        onRequestClose={() => setMostrarCalendario(false)}
      >
        {/* Fondo oscuro detrás del calendario. */}
        <View style={styles.calendarioOverlay}>
          {/* Caja blanca del calendario. */}
          <View style={styles.calendarioContainer}>
            {/* Encabezado con flechas y mes. */}
            <View style={styles.calendarioHeader}>
              {/* Botón para ir al mes anterior. */}
              <TouchableOpacity style={styles.calendarioBtn} onPress={mesAnterior}>
                <Text style={styles.calendarioBtnText}>‹</Text>
              </TouchableOpacity>
              {/* Nombre del mes y año. */}
              <Text style={styles.calendarioMes}>
                {obtenerNombreMes(mesCalendario)} {anoCalendario}
              </Text>
              {/* Botón para ir al mes siguiente. */}
              <TouchableOpacity style={styles.calendarioBtn} onPress={mesSiguiente}>
                <Text style={styles.calendarioBtnText}>›</Text>
              </TouchableOpacity>
            </View>
            {/* Fila con los nombres de los días. */}
            <View style={styles.calendarioDiasSemana}>
              <Text style={styles.calendarioDiaSemana}>Lu</Text>
              <Text style={styles.calendarioDiaSemana}>Ma</Text>
              <Text style={styles.calendarioDiaSemana}>Mi</Text>
              <Text style={styles.calendarioDiaSemana}>Ju</Text>
              <Text style={styles.calendarioDiaSemana}>Vi</Text>
              <Text style={styles.calendarioDiaSemana}>Sa</Text>
              <Text style={styles.calendarioDiaSemana}>Do</Text>
            </View>
            {/* Cuadrícula de días. */}
            <View style={styles.calendarioGrid}>
              {/* Dibuja cada elemento de la lista de días. */}
              {generarDiasCalendario().map((dia, index) => (
                // Si es un hueco (null) dibuja un espacio vacío; si no, un botón con el número.
                dia === null ? (
                  // Espacio vacío.
                  <View key={index} style={styles.calendarioDiaVacio} />
                ) : (
                  // Botón del día; al tocarlo guarda esa fecha.
                  <TouchableOpacity
                    key={index}
                    style={styles.calendarioDia}
                    onPress={() => seleccionarDiaCalendario(dia)}
                  >
                    {/* Número del día. */}
                    <Text style={styles.calendarioDiaTexto}>{dia}</Text>
                  </TouchableOpacity>
                )
              ))}
            </View>
            {/* Botón para cerrar el calendario sin elegir. */}
            <TouchableOpacity style={styles.calendarioCerrar} onPress={() => setMostrarCalendario(false)}>
              <Text style={styles.calendarioCerrarText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      {/* Ventana para elegir un paciente (autocompletar) */}
      {/* Ventana que ocupa toda la pantalla. */}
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
    </View>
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
    fontSize: 16,
    color: '#5e5d62',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5e5d62',
    marginBottom: 20,
    alignSelf: 'flex-start',
  },
  autocompleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  input1: {
    width: '100%',
    borderWidth: 2,
    borderColor: '#ae1341',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  inputAutocomplete: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#bd1849',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  botonAutocompletar: {
    backgroundColor: '#0dd9ef',
    paddingHorizontal: 15,
  },
  input2: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#06ff6e',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input3: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#f0f0f0',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#edeaea',
    color: '#111827',
  },
  input4: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#f5a623',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input5: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#bd1849',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input6: {
    width: '100%',
    borderWidth: 2,
    borderColor: '#570707',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input7: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#06ff6e',
    borderRadius: 6,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input8: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#030303',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  mapaAyuda: {
    marginTop: 6,
    fontSize: 12,
    color: '#374151',
  },
  input9: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#f5a623',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input10: {
    width: '100%',
    borderWidth: 2,
    borderColor: '#bd1849',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  input11: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#570707',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    height: 80,
    textAlignVertical: 'top',
    backgroundColor: '#fff',
    color: '#111827',
  },
  input12: {
    width: '100%',
    borderWidth: 1.5,
    borderColor: '#06ff6e',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    height: 80,
    textAlignVertical: 'top',
    backgroundColor: '#fff',
    color: '#111827',
  },
  input13: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#0e0e0e',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    height: 80,
    textAlignVertical: 'top',
    backgroundColor: '#fff',
    color: '#111827',
  },
  botonPaciente: {
    width: '100%',
    marginTop: 20,
    backgroundColor: '#575757',
  },
  botonGuardar: {
    width: '100%',
    marginTop: 10,
    backgroundColor: '#73470a',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: '#fafafa',
    paddingTop: 70,
    paddingHorizontal: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  modalClose: {
    backgroundColor: '#5e5d62',
    paddingHorizontal: 15,
  },
  modalLoading: {
    fontSize: 16,
    color: '#5e5d62',
    textAlign: 'center',
    marginTop: 20,
  },
  modalEmpty: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    marginTop: 20,
  },
  modalList: {
    flex: 1,
  },
  pacienteItem: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    elevation: 2,
  },
  pacienteItemNombre: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteItemInfo: {
    fontSize: 14,
    color: '#5e5d62',
    marginTop: 3,
  },
  botonFecha: {
    backgroundColor: '#858181',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 10,
    alignItems: 'center',
    
  },
  botonFechaText: {
    color: '#e7890f',
    fontWeight: '700',
    fontSize: 15,
  },
  calendarioOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  calendarioContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 320,
    elevation: 10,
  },
  calendarioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
  },
  calendarioBtn: {
    padding: 8,
  },
  calendarioBtnText: {
    fontSize: 22,
    color: '#570707',
  },
  calendarioMes: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#111827',
  },
  calendarioDiasSemana: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  calendarioDiaSemana: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6b7280',
    textAlign: 'center',
    width: 32,
  },
  calendarioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  calendarioDia: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  calendarioDiaVacio: {
    width: 36,
    height: 36,
    marginBottom: 6,
  },
  calendarioDiaTexto: {
    fontSize: 14,
    color: '#111827',
  },
  calendarioCerrar: {
    backgroundColor: '#570707',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  calendarioCerrarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
