import { View, Text, TextInput, ScrollView, StyleSheet, Alert, FlatList, TouchableOpacity, Modal } from 'react-native';
import React, {useState, useEffect, useMemo} from 'react';
import { Button, List } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ref, onValue, off, push, set, remove } from 'firebase/database';
import { scheduleLocalNotification } from '@/hooks/useNotifications';
import database from '../../firebaseConfig';

interface Reserva {
  id: string;
  mascota: string;
  dueño: string;
  fecha: string;
  hora: string;
  servicio: string;
}

interface PacienteReserva {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
  dueno?: string;
}

export default function Reservas() {
  const [nombreMascota, setNombreMascota] = useState("");
  const [nombreDueno, setNombreDueno] = useState("");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [servicio, setServicio] = useState("");
  const [mostrarModalFecha, setMostrarModalFecha] = useState(false);
  const [fechaActual, setFechaActual] = useState(new Date());
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [cargando, setCargando] = useState(true);
  const [pacientes, setPacientes] = useState<PacienteReserva[]>([]);
  const [modalAutocompletar, setModalAutocompletar] = useState(false);
  const insets = useSafeAreaInsets();

  const getMesNombre = (mes: number) => {
    const meses = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
    return meses[mes];
  };

  const sumarDias = (fecha: Date, dias: number) => {
    const nueva = new Date(fecha);
    nueva.setDate(nueva.getDate() + dias);
    return nueva;
  };

  const formatFecha = (fecha: Date) => {
    const d = String(fecha.getDate()).padStart(2, '0');
    const m = String(fecha.getMonth() + 1).padStart(2, '0');
    const y = fecha.getFullYear();
    return `${d}/${m}/${y}`;
  };

  const seleccionarDia = (dias: number) => {
    const nueva = sumarDias(fechaActual, dias);
    setFechaActual(nueva);
    setFecha(formatFecha(nueva));
  };

  const cambiarMes = (incremento: number) => {
    const nueva = new Date(fechaActual.getFullYear(), fechaActual.getMonth() + incremento, 1);
    setFechaActual(nueva);
  };

  const confirmarFecha = () => {
    setFecha(formatFecha(fechaActual));
    setMostrarModalFecha(false);
  };

  useEffect(() => {
    const reservasRef = ref(database, 'reservas');
    onValue(reservasRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const listaReservas: Reserva[] = Object.keys(data).map((key) => ({
          id: key,
          mascota: data[key].mascota || '',
          dueño: data[key].dueño || '',
          fecha: data[key].fecha || '',
          hora: data[key].hora || '',
          servicio: data[key].servicio || '',
        }));
        setReservas(listaReservas);
      } else {
        setReservas([]);
      }
      setCargando(false);
    });

    const pacientesRef = ref(database, 'pacientes');
    onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: PacienteReserva[] = Object.keys(data).map((key) => ({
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
    });

    return () => {
      off(reservasRef);
      off(pacientesRef);
    };
  }, []);

  const abrirAutocompletar = () => {
    setModalAutocompletar(true);
  };

  const pacientesDisponibles = useMemo(() => {
    const mapa = new Map<string, PacienteReserva>();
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

  const seleccionarPaciente = (paciente: PacienteReserva) => {
    setNombreMascota(paciente.nombre);
    if (paciente.dueno) setNombreDueno(paciente.dueno);
    setModalAutocompletar(false);
  };

  const crearReserva = async () => {
    if (!nombreMascota || !fecha || !hora) {
      Alert.alert("Campos requeridos", "Debe ingresar nombre de mascota, fecha y hora.");
      return;
    }

    try {
      const reservasRef = ref(database, 'reservas');
      const nuevaRef = push(reservasRef);
      await set(nuevaRef, {
        mascota: nombreMascota,
        dueño: nombreDueno.trim() || 'No especificado',
        fecha,
        hora,
        servicio,
        timestamp: Date.now(),
      });

      setNombreMascota("");
      setNombreDueno("");
      setFecha("");
      setHora("");
      setServicio("");
      setModalAutocompletar(false);

      await scheduleLocalNotification(
        "Reserva creada",
        `Cita para ${nombreMascota} el ${fecha} a las ${hora}`,
        5
      );
    } catch (error) {
      console.error('Error al crear reserva:', error);
      Alert.alert("Error", "No se pudo crear la reserva. Verifica tu conexión a Firebase.");
    }
  };

  const eliminarReserva = async (id: string) => {
    try {
      await remove(ref(database, `reservas/${id}`));
    } catch (error) {
      console.error('Error al eliminar reserva:', error);
      Alert.alert("Error", "No se pudo eliminar la reserva.");
    }
  };

  const renderPacienteItem = ({ item }: { item: PacienteReserva }) => (
    <TouchableOpacity style={styles.pacienteItem} onPress={() => seleccionarPaciente(item)}>
      <Text style={styles.pacienteItemNombre}>�Y�� {item.nombre}</Text>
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

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.content, {
          paddingTop: insets.top + 70,
          paddingBottom: 80 + insets.bottom,
        }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Crear Reserva</Text>

        <View style={styles.autocompleteRow}>
          <TextInput
            style={styles.inputAutocomplete}
            placeholder="Nombre de la mascota"
            value={nombreMascota}
            onChangeText={setNombreMascota}
          />
          <Button mode="contained" onPress={abrirAutocompletar} style={styles.botonAutocompletar}>
            Autocompletar
          </Button>
        </View>

        <TextInput
          style={styles.input}
          placeholder="Nombre del dueño"
          value={nombreDueno}
          onChangeText={setNombreDueno}
        />

        <TouchableOpacity style={[styles.input, styles.fechaInput]} onPress={() => setMostrarModalFecha(true)}>
          <Text style={fecha ? styles.fechaText : styles.fechaPlaceholder}>
            {fecha || "Fecha (dd/mm/aaaa)"}
          </Text>
        </TouchableOpacity>

        <TextInput
          style={styles.input}
          placeholder="Hora (hh:mm)"
          value={hora}
          onChangeText={setHora}
        />
        <TextInput
          style={styles.input}
          placeholder="Servicio (ej: Consulta, Vacunación)"
          value={servicio}
          onChangeText={setServicio}
        />

        <Button
          mode="contained"
          icon="calendar-plus"
          onPress={crearReserva}
          style={styles.boton}
        >
          Reservar
        </Button>

        <Text style={styles.subtitle}>Mis Reservas</Text>
        {cargando ? (
          <Text style={styles.noReservas}>Cargando...</Text>
        ) : reservas.length === 0 ? (
          <Text style={styles.noReservas}>No hay reservas aún</Text>
        ) : (
          reservas.map((r) => (
            <View key={r.id} style={styles.reservaItem}>
              <List.Item
                title={r.mascota}
                description={`Dueño: ${r.dueño} | ${r.fecha} ${r.hora} | ${r.servicio}`}
                left={() => <List.Icon icon="calendar" />}
              />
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

      <Modal
        visible={mostrarModalFecha}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setMostrarModalFecha(false)}
      >
        <View style={styles.fechaModalOverlay}>
          <View style={styles.fechaModalContent}>
            <View style={styles.fechaModalHeader}>
              <Text style={styles.fechaModalTitle}>Seleccionar Fecha</Text>
              <TouchableOpacity onPress={() => setMostrarModalFecha(false)}>
                <Text style={styles.fechaModalClose}>�o.</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.fechaNavRow}>
              <TouchableOpacity onPress={() => cambiarMes(-1)}>
                <Text style={styles.fechaNavBtn}>�-?</Text>
              </TouchableOpacity>
              <Text style={styles.fechaMesTitulo}>
                {getMesNombre(fechaActual.getMonth())} {fechaActual.getFullYear()}
              </Text>
              <TouchableOpacity onPress={() => cambiarMes(1)}>
                <Text style={styles.fechaNavBtn}>�-�</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.fechaSemana}>
              {["Dom","Lun","Mar","Mié","Jue","Vie","Sáb"].map((d) => (
                <Text key={d} style={styles.fechaSemanaDia}>{d}</Text>
              ))}
            </View>

            <View style={styles.fechaGrid}>
              {Array.from({ length: fechaActual.getDay() }).map((_, i) => (
                <View key={`empty-${i}`} style={styles.fechaEmpty} />
              ))}
              {Array.from({ length: new Date(fechaActual.getFullYear(), fechaActual.getMonth() + 1, 0).getDate() }).map((_, i) => {
                const dia = i + 1;
                const esHoy = (() => {
                  const hoy = new Date();
                  return hoy.getDate() === dia &&
                         hoy.getMonth() === fechaActual.getMonth() &&
                         hoy.getFullYear() === fechaActual.getFullYear();
                })();
                const estaSeleccionado = formatFecha(fechaActual) === formatFecha(new Date(fechaActual.getFullYear(), fechaActual.getMonth(), dia));
                return (
                  <TouchableOpacity
                    key={`dia-${dia}`}
                    style={[
                      styles.fechaDia,
                      esHoy && styles.fechaDiaHoy,
                      estaSeleccionado && styles.fechaDiaSeleccionado,
                    ]}
                    onPress={() => seleccionarDia(i)}
                  >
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

            <Button mode="contained" onPress={confirmarFecha} style={styles.fechaModalBtn}>
              Confirmar: {formatFecha(fechaActual)}
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fafafa' },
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
