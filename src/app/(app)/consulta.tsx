import { View, Text, TextInput, ScrollView, StyleSheet, Alert, FlatList, TouchableOpacity, Modal } from 'react-native';
import React, {useState, useEffect, useMemo} from 'react';
import { Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, UrlTile, Callout } from 'react-native-maps';
import { ref, push, set, onValue, off } from 'firebase/database';
import { scheduleLocalNotification } from '@/hooks/useNotifications';
import database from '../../firebaseConfig';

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

interface PacienteAuto {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
  dueno?: string;
}

interface ReservaAuto {
  id: string;
  mascota: string;
  dueño: string;
}

export default function Consulta() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [formData, setFormData] = useState({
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
  const [pacientes, setPacientes] = useState<PacienteAuto[]>([]);
  const [reservas, setReservas] = useState<ReservaAuto[]>([]);
  const [modalAutocompletar, setModalAutocompletar] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [mostrarCalendario, setMostrarCalendario] = useState(false);
  const [mesCalendario, setMesCalendario] = useState(new Date().getMonth());
  const [anoCalendario, setAnoCalendario] = useState(new Date().getFullYear());
  const [modalMapa, setModalMapa] = useState(false);
  const [mapRegion, setMapRegion] = useState({
    latitude: -16.5,
    longitude: -68.15,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });
  const [marcadorSeleccionado, setMarcadorSeleccionado] = useState<{ latitude: number; longitude: number; direccion: string } | null>(null);
  const [ubicacionUsuario, setUbicacionUsuario] = useState<{ latitude: number; longitude: number; direccion: string } | null>(null);
  const [terminoBusqueda, setTerminoBusqueda] = useState('');
  const [resultadosBusqueda, setResultadosBusqueda] = useState<{ properties: { formatted?: string; name?: string; latlon?: string } }[]>([]);
  const [buscandoDireccion, setBuscandoDireccion] = useState(false);

  useEffect(() => {
    const pacientesRef = ref(database, 'pacientes');
    onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: PacienteAuto[] = Object.keys(data).map((key) => ({
          id: key,
          nombre: data[key].nombre || '',
          especie: data[key].especie || '',
          raza: data[key].raza || '',
          color: data[key].color || '',
          edad: data[key].edad || 0,
        }));
        setPacientes(lista);
      } else {
        setPacientes([]);
      }
      setCargando(false);
    });

    const reservasRef = ref(database, 'reservas');
    onValue(reservasRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: ReservaAuto[] = Object.keys(data).map((key) => ({
          id: key,
          mascota: data[key].mascota || '',
          dueño: data[key].dueño || '',
        }));
        setReservas(lista);
      } else {
        setReservas([]);
      }
    });

    return () => {
      off(pacientesRef);
      off(reservasRef);
    };
  }, []);

  const updateField = (field: string, value: string) => {
    setFormData({ ...formData, [field]: value });
  };

  const abrirAutocompletar = () => {
    setModalAutocompletar(true);
  };

  const pacientesDisponibles = useMemo(() => {
    const mapa = new Map<string, PacienteAuto>();
    pacientes.forEach((p) => {
      const clave = p.nombre.trim().toLowerCase();
      if (clave) mapa.set(clave, { ...p });
    });
    reservas.forEach((r) => {
      const clave = r.mascota.trim().toLowerCase();
      if (!clave) return;
      const existente = mapa.get(clave);
      if (existente) {
        if (!existente.dueno && r.dueño) existente.dueno = r.dueño;
      } else {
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
    return Array.from(mapa.values());
  }, [pacientes, reservas]);

  const seleccionarPaciente = (paciente: PacienteAuto) => {
    setFormData({
      ...formData,
      nombreMascota: paciente.nombre,
      especie: paciente.especie,
      raza: paciente.raza,
      color: paciente.color,
      edad: paciente.edad > 0 ? String(paciente.edad) : '',
      nombreDueno: paciente.dueno || formData.nombreDueno,
    });
    setModalAutocompletar(false);
  };

  const abrirMapa = () => {
    setTerminoBusqueda('');
    setResultadosBusqueda([]);
    setMarcadorSeleccionado(null);
    setUbicacionUsuario(null);
    setMapRegion({
      latitude: -16.5,
      longitude: -68.15,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    });
    setModalMapa(true);
  };

  const centrarMapaEnCoordenadas = (lat: number, lon: number, direccion: string) => {
    setMapRegion({
      latitude: lat,
      longitude: lon,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
    setMarcadorSeleccionado({ latitude: lat, longitude: lon, direccion });
  };

  const seleccionarResultadoDireccion = (resultado: { properties: { formatted?: string; name?: string; latlon?: string } }) => {
    setFormData({ ...formData, direccion: resultado.properties?.formatted || resultado.properties?.name || 'Dirección' });
    setModalMapa(false);
    setTerminoBusqueda('');
    setResultadosBusqueda([]);
  };

  const seleccionarDesdeMapa = () => {
    const ubicacion = ubicacionUsuario || marcadorSeleccionado;
    if (ubicacion) {
      setFormData({ ...formData, direccion: ubicacion.direccion });
      setModalMapa(false);
    }
  };

  const obtenerDireccionDesdeCoordenadas = async (lat: number, lon: number) => {
    try {
      const respuesta = await fetch(
        `https://api.geoapify.com/v1/geocode/reverse?lat=${lat}&lon=${lon}&lang=es&apiKey=bea5b306af5e4eaba5d5b13d8d90cf66`
      );
      const datos = await respuesta.json();
      if (datos.features && datos.features.length > 0) {
        const direccion = datos.features[0].properties.formatted || '';
        setUbicacionUsuario({ latitude: lat, longitude: lon, direccion });
        setMapRegion({ latitude: lat, longitude: lon, latitudeDelta: 0.01, longitudeDelta: 0.01 });
      }
    } catch (error) {
      console.error('Error obteniendo dirección:', error);
    }
  };

  const onMapPress = async (evento: { nativeEvent: { coordinate: { latitude: number; longitude: number } } }) => {
    const { latitude, longitude } = evento.nativeEvent.coordinate;
    await obtenerDireccionDesdeCoordenadas(latitude, longitude);
  };

  const buscarDireccionGeoapify = async () => {
    if (!terminoBusqueda.trim()) {
      Alert.alert('Error', 'Ingresa una dirección o lugar para buscar');
      return;
    }
    setBuscandoDireccion(true);
    try {
      const respuesta = await fetch(
        `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(terminoBusqueda.trim())}&lang=es&limit=5&apiKey=bea5b306af5e4eaba5d5b13d8d90cf66`
      );
      const datos = await respuesta.json();
      setResultadosBusqueda(datos.features || []);
    } catch (error) {
      console.error('Error buscando dirección:', error);
      Alert.alert('Error', 'No se pudo buscar la dirección');
    } finally {
      setBuscandoDireccion(false);
    }
  };

  const toggleCalendario = () => {
    setMostrarCalendario(!mostrarCalendario);
  };

  const mesAnterior = () => {
    if (mesCalendario === 0) {
      setMesCalendario(11);
      setAnoCalendario(anoCalendario - 1);
    } else {
      setMesCalendario(mesCalendario - 1);
    }
  };

  const mesSiguiente = () => {
    if (mesCalendario === 11) {
      setMesCalendario(0);
      setAnoCalendario(anoCalendario + 1);
    } else {
      setMesCalendario(mesCalendario + 1);
    }
  };

  const obtenerNombreMes = (mes: number) => {
    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    return meses[mes];
  };

  const generarDiasCalendario = () => {
    const primerDia = new Date(anoCalendario, mesCalendario, 1).getDay();
    const diasEnMes = new Date(anoCalendario, mesCalendario + 1, 0).getDate();
    const dias = [];
    for (let i = 0; i < primerDia; i++) dias.push(null);
    for (let i = 1; i <= diasEnMes; i++) dias.push(i);
    return dias;
  };

  const seleccionarDiaCalendario = (dia: number) => {
    const fechaStr = `${String(dia).padStart(2, '0')}/${String(mesCalendario + 1).padStart(2, '0')}/${anoCalendario}`;
    setFormData({ ...formData, fecha: fechaStr });
    setMostrarCalendario(false);
  };

  const guardarConsulta = async () => {
    if (!formData.nombreMascota || !formData.nombreDueno) {
      Alert.alert("Campos requeridos", "Debe ingresar el nombre de la mascota y el nombre del dueño.");
      return;
    }

    try {
      const consultasRef = ref(database, 'consultas');
      const nuevoRef = push(consultasRef);
      await set(nuevoRef, {
        ...formData,
        timestamp: Date.now(),
      });

      const nombrePaciente = formData.nombreMascota.trim();
      const clavePaciente = nombrePaciente.replace(/[.#$\[\]\/]/g, '_');
      const edadPaciente = Math.min(
        Math.max(parseInt(formData.edad, 10) || 0, 0),
        50
      );

      try {
        await set(ref(database, `pacientes/${clavePaciente}`), {
          nombre: nombrePaciente,
          especie: formData.especie.trim() || 'No especificada',
          raza: formData.raza || '',
          color: formData.color || '',
          edad: edadPaciente,
        });
      } catch (pacienteError) {
        console.warn('No se pudo sincronizar el paciente:', pacienteError);
      }

      await scheduleLocalNotification(
        "Consulta guardada",
        `Ficha de ${formData.nombreMascota} registrada correctamente`,
        3
      );
      router.push("/pacientes");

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

      setTerminoBusqueda('');
      setResultadosBusqueda([]);
      setMarcadorSeleccionado(null);
      setUbicacionUsuario(null);
      setMapRegion({
        latitude: -16.5,
        longitude: -68.15,
        latitudeDelta: 0.05,
        longitudeDelta: 0.05,
      });
    } catch (error) {
      console.error('Error al guardar consulta:', error);
      Alert.alert("Error", "No se pudo guardar la consulta. Verifica tu conexión a Firebase.");
    }
  };

  const renderPacienteItem = ({ item }: { item: PacienteAuto }) => (
    <TouchableOpacity
      style={styles.pacienteItem}
      onPress={() => seleccionarPaciente(item)}
    >
      <Text style={styles.pacienteItemNombre}>{item.nombre}</Text>
      <Text style={styles.pacienteItemInfo}>
        {[item.especie, item.raza].filter(Boolean).join(' - ') || 'Sin datos de especie/raza'}
      </Text>
      {(item.color || item.edad > 0) && (
        <Text style={styles.pacienteItemInfo}>
          {item.color ? `Color: ${item.color}` : ''}{item.color && item.edad > 0 ? ' | ' : ''}{item.edad > 0 ? `Edad: ${item.edad} años` : ''}
        </Text>
      )}
      {item.dueno ? <Text style={styles.pacienteItemInfo}>Dueño: {item.dueno}</Text> : null}
    </TouchableOpacity>
  );

  if (cargando) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.loadingText}>Cargando consulta...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, {
          paddingTop: insets.top + 70,
          paddingBottom: 80 + insets.bottom,
        }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Consulta</Text>

        <View style={styles.autocompleteRow}>
          <TextInput
            style={styles.inputAutocomplete}
            placeholder="Nombre de la mascota"
            placeholderTextColor="#000000"
            value={formData.nombreMascota}
            onChangeText={(v) => updateField("nombreMascota", v)}
          />
          <Button mode="contained" onPress={abrirAutocompletar} style={styles.botonAutocompletar}>
            Autocompletar
          </Button>
        </View>

        <TextInput
          style={styles.input2}
          placeholder="Especie"
          placeholderTextColor="#050505"
          value={formData.especie}
          onChangeText={(v) => updateField("especie", v)}
        />
        <TextInput
          style={styles.input3}
          placeholder="Raza"
          placeholderTextColor="#000000"
          value={formData.raza}
          onChangeText={(v) => updateField("raza", v)}
        />
        <TextInput
          style={styles.input4}
          placeholder="Color"
          placeholderTextColor="#050505"
          value={formData.color}
          onChangeText={(v) => updateField("color", v)}
        />
        <TextInput
          style={styles.input5}
          placeholder="Edad"
          placeholderTextColor="#000000"
          value={formData.edad}
          onChangeText={(v) => updateField("edad", v)}
          keyboardType="numeric"
        />
        <TextInput
          style={styles.input6}
          placeholder="Nombre del dueño"
          placeholderTextColor="#000000"
          value={formData.nombreDueno}
          onChangeText={(v) => updateField("nombreDueno", v)}
        />
        <TextInput
          style={styles.input7}
          placeholder="Teléfono"
          placeholderTextColor="#050505"
          value={formData.telefono}
          onChangeText={(v) => updateField("telefono", v)}
          keyboardType="phone-pad"
        />
        <TextInput
          style={styles.input8}
          placeholder="Dirección (calle, ciudad, país)"
          placeholderTextColor="#6b7280"
          value={formData.direccion}
          onChangeText={(v) => updateField("direccion", v)}
        />
        <TouchableOpacity style={styles.botonMapa} onPress={abrirMapa}>
          <Text style={styles.botonMapaText}>🗺️ Abrir mapa</Text>
        </TouchableOpacity>
        {formData.direccion.trim() && (
          <Text style={styles.direccionGuardada}>Dirección registrada: {formData.direccion}</Text>
        )}
        <TouchableOpacity style={styles.botonFecha} onPress={toggleCalendario}>
          <Text style={styles.botonFechaText}>📅 {formData.fecha ? formData.fecha : 'Seleccionar fecha'}</Text>
        </TouchableOpacity>
        <TextInput
          style={styles.input10}
          placeholder="Peso"
          placeholderTextColor="#000000"
          value={formData.peso}
          onChangeText={(v) => updateField("peso", v)}
          keyboardType="numeric"
        />
        <TextInput
          style={styles.input11}
          placeholder="Motivo de la consulta"
          placeholderTextColor="#000000"
          value={formData.motivoConsulta}
          onChangeText={(v) => updateField("motivoConsulta", v)}
        />
        <TextInput
          style={styles.input12}
          placeholder="Diagnóstico"
          placeholderTextColor="#000000"
          value={formData.diagnostico}
          onChangeText={(v) => updateField("diagnostico", v)}
        />
        <TextInput
          style={styles.input13}
          placeholder="Tratamiento"
          placeholderTextColor="#010101"
          value={formData.tratamiento}
          onChangeText={(v) => updateField("tratamiento", v)}
        />

        <Button
          mode="contained"
          icon="paw"
          onPress={() => router.push("/pacientes")}
          style={styles.botonPaciente}
        >
          Ver Pacientes
        </Button>
        <Button
          mode="contained"
          icon="content-save"
          onPress={guardarConsulta}
          style={styles.botonGuardar}
        >
          Guardar Consulta
        </Button>
      </ScrollView>

      <Modal
        visible={modalMapa}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setModalMapa(false)}
      >
        <View style={styles.mapaOverlay}>
          <TextInput
            style={styles.mapaBuscarInput}
            placeholder="Buscar dirección o lugar..."
            placeholderTextColor="#6b7280"
            value={terminoBusqueda}
            onChangeText={setTerminoBusqueda}
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TouchableOpacity style={styles.botonBuscarMapa} onPress={buscarDireccionGeoapify}>
            <Text style={styles.botonBuscarMapaText}>
              {buscandoDireccion ? 'Buscando...' : 'Buscar'}
            </Text>
          </TouchableOpacity>
          <View style={styles.mapaContainer}>
            <MapView
              style={styles.mapaView}
              initialRegion={mapRegion}
              showsUserLocation={true}
              showsCompass={true}
              onRegionChange={(region) => setMapRegion(region)}
              onPress={onMapPress}
            >
              <UrlTile
                urlTemplate="https://maps.geoapify.com/v1/tile/osm-bright/{z}/{x}/{y}.png?apiKey=bea5b306af5e4eaba5d5b13d8d90cf66"
                maximumZ={19}
              />
              {resultadosBusqueda.map((resultado, index) => {
                const coords = resultado.properties?.latlon?.split(',') || ['0', '0'];
                return (
                  <Marker
                    key={index}
                    coordinate={{ latitude: parseFloat(coords[0]), longitude: parseFloat(coords[1]) }}
                    title={resultado.properties?.formatted || resultado.properties?.name || 'Lugar'}
                  onPress={() => seleccionarResultadoDireccion(resultado)}
                  />
                );
              })}
              {marcadorSeleccionado && (
                <Marker
                  coordinate={{
                    latitude: marcadorSeleccionado.latitude,
                    longitude: marcadorSeleccionado.longitude,
                  }}
                  title={marcadorSeleccionado.direccion}
                />
              )}
              {ubicacionUsuario && (
                <Marker
                  coordinate={{
                    latitude: ubicacionUsuario.latitude,
                    longitude: ubicacionUsuario.longitude,
                  }}
                  title={ubicacionUsuario.direccion}
                  pinColor="#ff0000"
                />
              )}
            </MapView>
          </View>
          {resultadosBusqueda.length > 0 && (
            <View style={styles.resultadosContainer}>
              <Text style={styles.resultadosTitle}>Resultados de búsqueda:</Text>
              {resultadosBusqueda.map((resultado, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.resultadoItem}
                  onPress={() => seleccionarResultadoDireccion(resultado)}
                >
                  <Text style={styles.resultadoTexto}>{resultado.properties?.formatted || resultado.properties?.name || 'Lugar'}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <TouchableOpacity style={styles.mapaCerrar} onPress={() => {
            const ubicacion = ubicacionUsuario || marcadorSeleccionado;
            if (ubicacion) {
              setFormData({ ...formData, direccion: ubicacion.direccion });
            }
            setModalMapa(false);
          }}>
            <Text style={styles.mapaCerrarText}>Cerrar</Text>
          </TouchableOpacity>
          {marcadorSeleccionado && (
            <TouchableOpacity style={styles.botonSeleccionarMapa} onPress={seleccionarDesdeMapa}>
              <Text style={styles.botonSeleccionarMapaText}>Seleccionar dirección</Text>
            </TouchableOpacity>
          )}
        </View>
      </Modal>
      <Modal
        visible={mostrarCalendario}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setMostrarCalendario(false)}
      >
        <View style={styles.calendarioOverlay}>
          <View style={styles.calendarioContainer}>
            <View style={styles.calendarioHeader}>
              <TouchableOpacity style={styles.calendarioBtn} onPress={mesAnterior}>
                <Text style={styles.calendarioBtnText}>‹</Text>
              </TouchableOpacity>
              <Text style={styles.calendarioMes}>
                {obtenerNombreMes(mesCalendario)} {anoCalendario}
              </Text>
              <TouchableOpacity style={styles.calendarioBtn} onPress={mesSiguiente}>
                <Text style={styles.calendarioBtnText}>›</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.calendarioDiasSemana}>
              <Text style={styles.calendarioDiaSemana}>Lu</Text>
              <Text style={styles.calendarioDiaSemana}>Ma</Text>
              <Text style={styles.calendarioDiaSemana}>Mi</Text>
              <Text style={styles.calendarioDiaSemana}>Ju</Text>
              <Text style={styles.calendarioDiaSemana}>Vi</Text>
              <Text style={styles.calendarioDiaSemana}>Sa</Text>
              <Text style={styles.calendarioDiaSemana}>Do</Text>
            </View>
            <View style={styles.calendarioGrid}>
              {generarDiasCalendario().map((dia, index) => (
                dia === null ? (
                  <View key={index} style={styles.calendarioDiaVacio} />
                ) : (
                  <TouchableOpacity
                    key={index}
                    style={styles.calendarioDia}
                    onPress={() => seleccionarDiaCalendario(dia)}
                  >
                    <Text style={styles.calendarioDiaTexto}>{dia}</Text>
                  </TouchableOpacity>
                )
              ))}
            </View>
            <TouchableOpacity style={styles.calendarioCerrar} onPress={() => setMostrarCalendario(false)}>
              <Text style={styles.calendarioCerrarText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
      <Modal
        visible={modalAutocompletar}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setModalAutocompletar(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Seleccionar Paciente</Text>
            <Button mode="contained" onPress={() => setModalAutocompletar(false)} style={styles.modalClose}>
              Cerrar
            </Button>
          </View>
          {pacientesDisponibles.length === 0 ? (
            <Text style={styles.modalEmpty}>No hay pacientes registrados. Crea uno primero.</Text>
          ) : (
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

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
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
    borderColor: '#bd1849',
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
    borderColor: '#0dd9ef',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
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
    borderColor: '#0dd9ef',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    backgroundColor: '#fff',
    color: '#111827',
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
    borderColor: '#0dd9ef',
    borderRadius: 8,
    padding: 10,
    marginTop: 10,
    height: 80,
    textAlignVertical: 'top',
    backgroundColor: '#fff',
    color: '#111827',
  },
  direccionGuardada: {
    marginTop: 8,
    fontSize: 14,
    color: '#5e5d62',
    fontWeight: '600',
  },
  botonPaciente: {
    width: '100%',
    marginTop: 20,
    backgroundColor: '#570707',
  },
  botonGuardar: {
    width: '100%',
    marginTop: 10,
    backgroundColor: '#bd1849',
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
    backgroundColor: '#0dd9ef',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 10,
    alignItems: 'center',
  },
  botonFechaText: {
    color: '#fff',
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
  botonMapa: {
    backgroundColor: '#0dd9ef',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flex: 1,
    alignItems: 'center',
  },
  botonMapaText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  mapaOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 10,
  },
  mapaContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    width: '95%',
    height: '75%',
    maxHeight: 600,
    elevation: 10,
    overflow: 'hidden',
  },
  mapaView: {
    flex: 1,
  },
  mapaBuscarInput: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: '#fff',
    color: '#111827',
    fontSize: 14,
  },
  botonBuscarMapa: {
    backgroundColor: '#0dd9ef',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
    marginHorizontal: 12,
    marginBottom: 12,
  },
  botonBuscarMapaText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  mapaCerrar: {
    position: 'absolute',
    top: 30,
    right: 20,
    backgroundColor: '#570707',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    zIndex: 100,
  },
  mapaCerrarText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  botonSeleccionarMapa: {
    backgroundColor: '#0dd9ef',
    borderRadius: 8,
    paddingVertical: 12,
    alignSelf: 'center',
    width: '80%',
    marginBottom: 12,
  },
  botonSeleccionarMapaText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
  resultadosContainer: {
    marginTop: 12,
    maxHeight: 200,
  },
  resultadosTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#5e5d62',
    marginBottom: 8,
  },
  resultadoItem: {
    backgroundColor: '#f9fafb',
    borderRadius: 8,
    padding: 10,
    marginBottom: 6,
  },
  resultadoTexto: {
    fontSize: 13,
    color: '#111827',
    lineHeight: 18,
  },
});
