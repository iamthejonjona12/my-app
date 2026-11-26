// Pantalla de consulta: formulario para registrar la ficha clínica de una mascota.
// Al guardar crea la consulta y además registra/actualiza el paciente.

// Componentes de React Native que usa la pantalla.
// Tamaño de letra y ancho máximo adaptados a la pantalla.
import { fs, anchoContenido } from '@/constants/responsive';
import { View, Text, TextInput, ScrollView, StyleSheet, Alert, TouchableOpacity, Modal, ActivityIndicator } from 'react-native';
// Importa React y los hooks de estado, efecto y memoria.
import React, {useState, useEffect, useMemo, useRef} from 'react';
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
// Búsqueda de direcciones con sugerencias.
import { buscarDirecciones, type SugerenciaDireccion } from '../../lib/leaflet-map-html';
// Campo con sugerencias mientras se escribe (estilo VS Code).
import AutocompleteInput, { type Sugerencia } from '../../components/autocomplete-input';
// Catálogo de especies y razas.
import { ESPECIES, razasDeEspecie } from '../../constants/razas';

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
  // Sugerencias de dirección mientras se escribe.
  const [sugerencias, setSugerencias] = useState<SugerenciaDireccion[]>([]);
  // true mientras se buscan direcciones.
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);
  // Punto al que debe moverse el mapa (al elegir una sugerencia).
  const [ubicacionMapa, setUbicacionMapa] = useState<{ lat: number; lng: number } | null>(null);
  // Temporizador y petición en curso de la búsqueda de direcciones.
  const temporizadorBusqueda = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peticionBusqueda = useRef<AbortController | null>(null);

  // Cancela la búsqueda pendiente al salir de la pantalla.
  useEffect(() => () => {
    if (temporizadorBusqueda.current) clearTimeout(temporizadorBusqueda.current);
    peticionBusqueda.current?.abort();
  }, []);

  // Al escribir la dirección: guarda el texto y busca sugerencias (espera 450 ms sin teclear).
  const escribirDireccion = (texto: string) => {
    setFormData((prev) => ({ ...prev, direccion: texto }));
    if (temporizadorBusqueda.current) clearTimeout(temporizadorBusqueda.current);
    peticionBusqueda.current?.abort();
    if (texto.trim().length < 3) {
      setSugerencias([]);
      setBuscandoDireccion(false);
      return;
    }
    setBuscandoDireccion(true);
    temporizadorBusqueda.current = setTimeout(async () => {
      const control = new AbortController();
      peticionBusqueda.current = control;
      try {
        const lista = await buscarDirecciones(texto, control.signal);
        if (!control.signal.aborted) setSugerencias(lista);
      } catch {
        // Búsqueda cancelada o sin conexión: no se muestran sugerencias.
      } finally {
        if (!control.signal.aborted) setBuscandoDireccion(false);
      }
    }, 450);
  };

  // Al elegir una sugerencia: la escribe en el campo y mueve el mapa a ese punto.
  const elegirSugerencia = (s: SugerenciaDireccion) => {
    const texto = s.detalle ? `${s.titulo}, ${s.detalle}` : s.titulo;
    setFormData((prev) => ({ ...prev, direccion: texto }));
    setUbicacionMapa({ lat: s.lat, lng: s.lng });
    setSugerencias([]);
  };

  // Al elegir especie: si la raza no corresponde a la nueva especie, la borra.
  const elegirEspecie = (especie: string) => {
    setFormData((prev) => ({
      ...prev,
      especie,
      raza: prev.raza && !razasDeEspecie(especie).includes(prev.raza) ? '' : prev.raza,
    }));
  };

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
    setFormData((prev) => ({
      ...prev,
      nombreMascota: paciente.nombre,
      especie: paciente.especie || prev.especie,
      raza: paciente.raza || prev.raza,
      color: paciente.color || prev.color,
      // La edad solo se pone si es mayor que 0.
      edad: paciente.edad > 0 ? String(paciente.edad) : prev.edad,
      // Si el paciente no tiene dueño, conserva el que ya estaba escrito.
      nombreDueno: paciente.dueno || prev.nombreDueno,
    }));
  };

  // Sugerencias para el nombre de la mascota (pacientes y reservas).
  const sugerenciasMascota = useMemo<Sugerencia<PacienteAuto>[]>(
    () =>
      pacientesDisponibles.map((p) => ({
        clave: p.id,
        etiqueta: p.nombre,
        icono: '🐾',
        detalle: [p.especie, p.raza, p.dueno ? `Dueño: ${p.dueno}` : ''].filter(Boolean).join(' · ') || undefined,
        dato: p,
      })),
    [pacientesDisponibles]
  );

  // Sugerencias de especie.
  const sugerenciasEspecie = useMemo<Sugerencia[]>(
    () => ESPECIES.map((e) => ({ clave: e, etiqueta: e, icono: '◆' })),
    []
  );

  // Sugerencias de raza según la especie escrita.
  const sugerenciasRaza = useMemo<Sugerencia[]>(
    () => razasDeEspecie(formData.especie).map((r) => ({ clave: r, etiqueta: r, icono: '◇' })),
    [formData.especie]
  );

  // Sugerencias de dueño (de pacientes y reservas, sin repetir).
  const sugerenciasDueno = useMemo<Sugerencia[]>(() => {
    const nombres = new Map<string, string>();
    pacientesDisponibles.forEach((p) => {
      const n = (p.dueno || '').trim();
      if (n) nombres.set(n.toLowerCase(), n);
    });
    reservas.forEach((r) => {
      const n = (r.dueño || '').trim();
      if (n) nombres.set(n.toLowerCase(), n);
    });
    return Array.from(nombres.values()).map((n) => ({ clave: n, etiqueta: n, icono: '👤' }));
  }, [pacientesDisponibles, reservas]);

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
        contentContainerStyle={[anchoContenido, styles.scrollContent, {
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

        {/* Nombre de la mascota: al escribir sugiere pacientes y al elegir uno rellena sus datos. */}
        <AutocompleteInput
          style={styles.inputMascota}
          placeholder="Nombre de la mascota"
          placeholderTextColor="#000000"
          value={formData.nombreMascota}
          onChangeText={(v) => setFormData((prev) => ({ ...prev, nombreMascota: v }))}
          sugerencias={sugerenciasMascota}
          onAceptar={(s) => s.dato && seleccionarPaciente(s.dato)}
        />

        {/* Datos de la mascota y del dueño */}
        {/* Campo de la especie. */}
        <AutocompleteInput
          style={styles.input2}
          placeholder="Especie"
          placeholderTextColor="#050505"
          value={formData.especie}
          onChangeText={(v) => setFormData((prev) => ({ ...prev, especie: v }))}
          sugerencias={sugerenciasEspecie}
          onAceptar={(s) => elegirEspecie(s.etiqueta)}
          mostrarAlEnfocar
        />
        {/* Campo de la raza (sugiere las razas de la especie escrita). */}
        <AutocompleteInput
          style={styles.input3}
          placeholder="Raza"
          placeholderTextColor="#000000"
          value={formData.raza}
          onChangeText={(v) => setFormData((prev) => ({ ...prev, raza: v }))}
          sugerencias={sugerenciasRaza}
          onAceptar={(s) => setFormData((prev) => ({ ...prev, raza: s.etiqueta }))}
          mostrarAlEnfocar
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
        <AutocompleteInput
          style={styles.input6}
          placeholder="Nombre del dueño"
          placeholderTextColor="#000000"
          value={formData.nombreDueno}
          onChangeText={(v) => setFormData((prev) => ({ ...prev, nombreDueno: v }))}
          sugerencias={sugerenciasDueno}
          onAceptar={(s) => setFormData((prev) => ({ ...prev, nombreDueno: s.etiqueta }))}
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
          onChangeText={escribirDireccion}
          autoCorrect={false}
        />
        {/* Sugerencias de dirección mientras se escribe. */}
        {buscandoDireccion && (
          <View style={styles.sugerenciasCargando}>
            <ActivityIndicator size="small" color="#5B4FE9" />
            <Text style={styles.sugerenciaDetalle}>Buscando direcciones…</Text>
          </View>
        )}
        {!buscandoDireccion && sugerencias.length > 0 && (
          <View style={styles.sugerencias}>
            {sugerencias.map((s) => (
              <TouchableOpacity key={s.id} style={styles.sugerencia} onPress={() => elegirSugerencia(s)}>
                <Text style={styles.sugerenciaTitulo} numberOfLines={1}>📍 {s.titulo}</Text>
                {s.detalle ? <Text style={styles.sugerenciaDetalle} numberOfLines={2}>{s.detalle}</Text> : null}
              </TouchableOpacity>
            ))}
          </View>
        )}
        {/* Mapa: al tocar un punto, su dirección se escribe en el campo de arriba. */}
        <Text style={styles.mapaAyuda}>Escribe para buscar o toca el mapa para elegir la dirección</Text>
        <LeafletMapPicker
          ubicacion={ubicacionMapa}
          onSelect={(direccion) => {
            setSugerencias([]);
            setFormData((prev) => ({ ...prev, direccion }));
          }}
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
    fontSize: fs(16),
    color: '#5e5d62',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
  },
  title: {
    fontSize: fs(24),
    fontWeight: 'bold',
    color: '#5e5d62',
    marginBottom: 20,
    alignSelf: 'flex-start',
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
  inputMascota: {
    width: '100%',
    borderWidth: 2,
    borderColor: '#bd1849',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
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
  sugerencias: {
    width: '100%',
    marginTop: 4,
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 8,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  sugerencia: { paddingVertical: 10, paddingHorizontal: 12, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  sugerenciaTitulo: { fontSize: fs(15), fontWeight: '600', color: '#111827' },
  sugerenciaDetalle: { fontSize: fs(12), color: '#6b7280', marginTop: 2 },
  sugerenciasCargando: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  mapaAyuda: {
    marginTop: 6,
    fontSize: fs(12),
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
    fontSize: fs(22),
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  modalClose: {
    backgroundColor: '#5e5d62',
    paddingHorizontal: 15,
  },
  modalLoading: {
    fontSize: fs(16),
    color: '#5e5d62',
    textAlign: 'center',
    marginTop: 20,
  },
  modalEmpty: {
    fontSize: fs(16),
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
    fontSize: fs(18),
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteItemInfo: {
    fontSize: fs(14),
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
    fontSize: fs(15),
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
    fontSize: fs(22),
    color: '#570707',
  },
  calendarioMes: {
    fontSize: fs(18),
    fontWeight: 'bold',
    color: '#111827',
  },
  calendarioDiasSemana: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  calendarioDiaSemana: {
    fontSize: fs(12),
    fontWeight: '700',
    color: '#6b7280',
    textAlign: 'center',
    width: '13.5%',
  },
  calendarioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  calendarioDia: {
    width: '13.5%',
    aspectRatio: 1,
    borderRadius: 999,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  calendarioDiaVacio: {
    width: '13.5%',
    aspectRatio: 1,
    marginBottom: 6,
  },
  calendarioDiaTexto: {
    fontSize: fs(14),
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
    fontSize: fs(14),
  },
});
