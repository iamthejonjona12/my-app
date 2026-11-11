import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import React, {useState, useEffect, useMemo} from 'react';
import { Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ref, onValue, off, remove, set } from 'firebase/database';
import database from '../../firebaseConfig';

interface Paciente {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
}

export default function Pacientes() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filtro, setFiltro] = useState("");
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [especie, setEspecie] = useState("");
  const [raza, setRaza] = useState("");
  const [color, setColor] = useState("");
  const [edad, setEdad] = useState("");

  useEffect(() => {
    const pacientesRef = ref(database, 'pacientes');
    onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const listaPacientes: Paciente[] = Object.keys(data).map((key) => ({
          id: key,
          nombre: data[key].nombre || '',
          especie: data[key].especie || '',
          raza: data[key].raza || '',
          color: data[key].color || '',
          edad: data[key].edad || 0,
        }));
        setPacientes(listaPacientes);
      } else {
        setPacientes([]);
      }
      setCargando(false);
    });

    return () => {
      off(pacientesRef);
    };
  }, []);

  const normalizar = (texto: string) =>
    (texto || '')
      .toString()
      .toLowerCase()
      .replace(/[á?�äâã]/g, 'a')
      .replace(/[éèëê]/g, 'e')
      .replace(/[íìïî]/g, 'i')
      .replace(/[óòöôõ]/g, 'o')
      .replace(/[úùüû]/g, 'u')
      .replace(/ñ/g, 'n')
      .trim();

  const pacientesFiltrados = useMemo(() => {
    const texto = normalizar(filtro);
    if (!texto) return pacientes;
    return pacientes.filter((p) =>
      [p.nombre, p.especie, p.raza, p.color].some((campo) =>
        normalizar(campo).includes(texto)
      )
    );
  }, [pacientes, filtro]);

  const iniciarEdicion = (paciente: Paciente) => {
    setEditandoId(paciente.id);
    setNombre(paciente.nombre);
    setEspecie(paciente.especie);
    setRaza(paciente.raza);
    setColor(paciente.color);
    setEdad(String(paciente.edad));
  };

  const guardarEdicion = async () => {
    if (!nombre || !especie) {
      Alert.alert("Campos requeridos", "Debe ingresar al menos el nombre y la especie.");
      return;
    }

    if (!editandoId) return;

    try {
      await set(ref(database, `pacientes/${editandoId}`), {
        nombre,
        especie,
        raza: raza || '',
        color: color || '',
        edad: Math.min(Math.max(parseInt(edad, 10) || 0, 0), 50),
      });

      setEditandoId(null);
      setNombre("");
      setEspecie("");
      setRaza("");
      setColor("");
      setEdad("");

      Alert.alert("??xito", "Paciente actualizado correctamente.");
    } catch (error) {
      console.error('Error al actualizar paciente:', error);
      Alert.alert("Error", "No se pudo actualizar el paciente.");
    }
  };

  const eliminarPaciente = async (id: string) => {
    try {
      await remove(ref(database, `pacientes/${id}`));
    } catch (error) {
      console.error('Error al eliminar paciente:', error);
    }
  };

  if (cargando) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.loadingText}>Cargando pacientes...</Text>
      </View>
    );
  }

  const listHeader = (
    <View>
      <Text style={styles.title}>Lista de Pacientes</Text>

      <TextInput
        style={styles.searchInput}
        placeholder="Buscar por nombre, especie, raza o color..."
        value={filtro}
        onChangeText={setFiltro}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />

      {pacientes.length === 0 ? (
        <Text style={styles.noPacientes}>No hay pacientes registrados</Text>
      ) : (
        <Text style={styles.resultadosTexto}>
          {pacientesFiltrados.length} de {pacientes.length} paciente(s)
        </Text>
      )}

      {editandoId && (
        <View style={styles.formContainer}>
          <Text style={styles.formTitle}>Editar Paciente</Text>
          <TextInput
            style={styles.input}
            placeholder="Nombre de la mascota *"
            value={nombre}
            onChangeText={setNombre}
          />
          <TextInput
            style={styles.input}
            placeholder="Especie *"
            value={especie}
            onChangeText={setEspecie}
          />
          <TextInput
            style={styles.input}
            placeholder="Raza"
            value={raza}
            onChangeText={setRaza}
          />
          <TextInput
            style={styles.input}
            placeholder="Color"
            value={color}
            onChangeText={setColor}
          />
          <TextInput
            style={styles.input}
            placeholder="Edad (años)"
            value={edad}
            onChangeText={setEdad}
            keyboardType="numeric"
          />
          <Button mode="contained" onPress={guardarEdicion} style={styles.botonGuardar}>
            Guardar Cambios
          </Button>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={[styles.scrollContent, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
        paddingHorizontal: 20,
      }]}
      data={pacientesFiltrados}
      extraData={filtro}
      keyExtractor={(item) => item.id}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={listHeader}
      renderItem={({ item }) => (
        <View style={styles.pacienteCard}>
          <TouchableOpacity onPress={() => router.push(`/historial?nombre=${encodeURIComponent(item.nombre)}`)}>
            <Text style={styles.pacienteNombre}>{item.nombre}</Text>
            <Text style={styles.pacienteInfo}>{item.especie} - {item.raza}</Text>
            <Text style={styles.pacienteInfo}>Color: {item.color} | Edad: {item.edad} años</Text>
          </TouchableOpacity>
          <Button
            mode="contained"
            onPress={() => iniciarEdicion(item)}
            style={styles.botonEditar}
            icon="pencil"
          >
            Editar Paciente
          </Button>
          <Button
            mode="contained"
            onPress={() => eliminarPaciente(item.id)}
            style={styles.botonEliminar}
            icon="delete"
            buttonColor="#ff4444"
          >
            Eliminar
          </Button>
        </View>
      )}
      ListEmptyComponent={<Text style={styles.noResults}>No se encontraron pacientes</Text>}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fafafa',
  },
  scrollContent: {
    flexGrow: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    color: '#5e5d62',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#5e5d62',
  },
  formContainer: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    elevation: 2,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#570707',
    marginBottom: 10,
  },
  input: {
    width: '100%',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 10,
    backgroundColor: '#fff',
    color: '#111827',
  },
  botonGuardar: {
    width: '100%',
    marginTop: 5,
    backgroundColor: '#0dd9ef',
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
  pacienteCard: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    elevation: 2,
  },
  pacienteNombre: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteInfo: {
    fontSize: 14,
    color: '#5e5d62',
    marginTop: 3,
  },
  botonEditar: {
    marginTop: 8,
    backgroundColor: '#0dd9ef',
    alignSelf: 'flex-start',
  },
  botonEliminar: {
    marginTop: 6,
    backgroundColor: '#ff4444',
    alignSelf: 'flex-start',
  },
  noPacientes: {
    textAlign: 'center',
    color: '#999',
    marginTop: 30,
    fontSize: 16,
  },
  noResults: {
    textAlign: 'center',
    color: '#999',
    marginTop: 30,
  },
  resultadosTexto: {
    color: '#5e5d62',
    marginBottom: 10,
    fontSize: 13,
  },
});
