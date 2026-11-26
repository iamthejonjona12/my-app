// Pantalla de pacientes: lista las mascotas registradas, permite buscarlas, editarlas y eliminarlas.

// Componentes de React Native que usa la pantalla.
// Tamaño de letra y ancho máximo adaptados a la pantalla.
import { fs, anchoContenido } from '@/constants/responsive';
import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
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
// Instancia de la base de datos.
import database from '../../firebaseConfig';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';
// Funciones para guardar y borrar con soporte sin conexión.
import { queuedRemove, queuedSet } from '../../lib/offline-queue';

// Datos de un paciente (mascota).
interface Paciente {
  // Id del paciente en Firebase.
  id: string;
  // Nombre de la mascota.
  nombre: string;
  // Especie (perro, gato...).
  especie: string;
  // Raza.
  raza: string;
  // Color.
  color: string;
  // Edad en años.
  edad: number;
  // Nombre del dueño (opcional).
  dueno?: string;
  // Latitud de la dirección (opcional).
  latitud?: number;
  // Longitud de la dirección (opcional).
  longitud?: number;
  // Dirección (opcional).
  direccion?: string;
}

// Componente de la pantalla de pacientes.
export default function Pacientes() {
  // Objeto para navegar entre pantallas.
  const router = useRouter();
  // Márgenes seguros de la pantalla.
  const insets = useSafeAreaInsets();
  // Usuario con sesión.
  const { user } = useAuth();
  // Id de la cuenta del usuario.
  const cuenta = user?.uid;
  // Texto del buscador, lista de pacientes y estado de carga.
  // Texto del buscador.
  const [filtro, setFiltro] = useState("");
  // Lista de pacientes.
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  // true mientras se cargan los pacientes.
  const [cargando, setCargando] = useState(true);
  // Campos del formulario de edición (editandoId indica qué paciente se edita).
  // Id del paciente que se está editando (null si ninguno).
  const [editandoId, setEditandoId] = useState<string | null>(null);
  // Cada estado guarda un campo del formulario de edición.
  const [nombre, setNombre] = useState("");
  const [especie, setEspecie] = useState("");
  const [raza, setRaza] = useState("");
  const [color, setColor] = useState("");
  const [edad, setEdad] = useState("");
  const [dueno, setDueno] = useState("");
  const [latitud, setLatitud] = useState("");
  const [longitud, setLongitud] = useState("");
  const [direccion, setDireccion] = useState("");

  // Escucha en tiempo real los pacientes guardados en Firebase.
  useEffect(() => {
    // Referencia a "usuarios/<uid>/pacientes".
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
    // Se ejecuta cada vez que cambian los pacientes.
    onValue(pacientesRef, (snapshot) => {
      // Obtiene los datos.
      const data = snapshot.val();
      // Si hay datos, los convierte en lista (con valores por defecto si falta algo).
      if (data) {
        const listaPacientes: Paciente[] = Object.keys(data).map((key) => ({
          id: key,
          nombre: data[key].nombre || '',
          especie: data[key].especie || '',
          raza: data[key].raza || '',
          color: data[key].color || '',
          edad: data[key].edad || 0,
          dueno: data[key].dueno || '',
          latitud: data[key].latitud || undefined,
          longitud: data[key].longitud || undefined,
          direccion: data[key].direccion || '',
        }));
        // Guarda la lista en el estado.
        setPacientes(listaPacientes);
      } else {
        // Si no hay datos, la lista queda vacía.
        setPacientes([]);
      }
      // Termina la carga.
      setCargando(false);
    });

    // Al salir de la pantalla se deja de escuchar Firebase.
    return () => {
      // Deja de escuchar los cambios.
      off(pacientesRef);
    };
  }, [cuenta]);

  // Pasa el texto a minúsculas y quita acentos para que la búsqueda no los distinga.
  const normalizar = (texto: string) =>
    // Si el texto es null usa texto vacío,
    (texto || '')
      // lo convierte en texto,
      .toString()
      // lo pasa a minúsculas,
      .toLowerCase()
      // reemplaza las vocales con acento por vocales simples,
      .replace(/[á?�äâã]/g, 'a')
      .replace(/[éèëê]/g, 'e')
      .replace(/[íìïî]/g, 'i')
      .replace(/[óòöôõ]/g, 'o')
      .replace(/[úùüû]/g, 'u')
      // cambia la ñ por n
      .replace(/ñ/g, 'n')
      // y quita espacios al inicio y al final.
      .trim();

  // Lista filtrada según el texto del buscador (nombre, especie, raza o color).
  const pacientesFiltrados = useMemo(() => {
    // Texto del buscador normalizado.
    const texto = normalizar(filtro);
    // Si el buscador está vacío, muestra todos.
    if (!texto) return pacientes;
    // Deja los pacientes en los que algún campo contiene el texto buscado.
    return pacientes.filter((p) =>
      [p.nombre, p.especie, p.raza, p.color].some((campo) =>
        normalizar(campo).includes(texto)
      )
    );
  // Se recalcula solo cuando cambian los pacientes o el filtro.
  }, [pacientes, filtro]);

  // Carga los datos del paciente en el formulario para editarlo.
  const iniciarEdicion = (paciente: Paciente) => {
    // Guarda qué paciente se edita (esto muestra el formulario).
    setEditandoId(paciente.id);
    // Copia cada dato del paciente a su campo del formulario.
    setNombre(paciente.nombre);
    setEspecie(paciente.especie);
    setRaza(paciente.raza);
    setColor(paciente.color);
    setEdad(String(paciente.edad));
    setDueno(paciente.dueno || '');
    setLatitud(paciente.latitud ? String(paciente.latitud) : '');
    setLongitud(paciente.longitud ? String(paciente.longitud) : '');
    setDireccion(paciente.direccion || '');
  };

  // Guarda los cambios del paciente (si no hay conexión queda en la cola pendiente).
  const guardarEdicion = async () => {
    // Si falta nombre o especie, muestra un aviso y no guarda.
    if (!nombre || !especie) {
      Alert.alert("Campos requeridos", "Debe ingresar al menos el nombre y la especie.");
      return;
    }

    // Si no hay paciente en edición, no hace nada.
    if (!editandoId) return;

    try {
      // Guarda el paciente en "usuarios/<uid>/pacientes/<id>".
      const result = await queuedSet(cuenta ?? 'anonimo', rutaCuenta(cuenta, `pacientes/${editandoId}`), {
        nombre,
        especie,
        raza: raza || '',
        color: color || '',
        // La edad se limita entre 0 y 50.
        edad: Math.min(Math.max(parseInt(edad, 10) || 0, 0), 50),
        dueno: dueno || '',
        // Convierte latitud y longitud a número (si existen).
        latitud: latitud ? parseFloat(latitud) : undefined,
        longitud: longitud ? parseFloat(longitud) : undefined,
        direccion: direccion || '',
      });

      // Limpia el formulario después de guardar.
      // Cierra el formulario.
      setEditandoId(null);
      // Vacía cada campo.
      setNombre("");
      setEspecie("");
      setRaza("");
      setColor("");
      setEdad("");
      setDueno("");
      setLatitud("");
      setLongitud("");
      setDireccion("");

      // Avisa si se guardó en línea o quedó pendiente sin conexión.
      Alert.alert(
        result.queued ? "Guardado sin conexión" : "Éxito",
        result.queued ? "Paciente actualizado. Se sincronizará al reconectar." : "Paciente actualizado correctamente."
      );
    } catch (error) {
      // Si falla, lo muestra en consola y avisa al usuario.
      console.error('Error al actualizar paciente:', error);
      Alert.alert("Error", "No se pudo actualizar el paciente.");
    }
  };

  // Elimina un paciente (también funciona sin conexión).
  const eliminarPaciente = async (id: string) => {
    try {
      // Borra el paciente en "usuarios/<uid>/pacientes/<id>".
      await queuedRemove(cuenta ?? 'anonimo', rutaCuenta(cuenta, `pacientes/${id}`));
    } catch (error) {
      // Si falla, lo muestra en la consola.
      console.error('Error al eliminar paciente:', error);
    }
  };

  // Mensaje mientras se cargan los pacientes.
  if (cargando) {
    return (
      // Contenedor centrado.
      <View style={[styles.container, styles.centered]}>
        {/* Texto de carga. */}
        <Text style={styles.loadingText}>Cargando pacientes...</Text>
      </View>
    );
  }

  // Cabecera de la lista: título, buscador, contador y formulario de edición.
  const listHeader = (
    // Contenedor de la cabecera.
    <View>
      {/* Título. */}
      <Text style={styles.title}>Lista de Pacientes</Text>

      {/* Buscador. */}
      <TextInput
        style={styles.searchInput}
        placeholder="Buscar por nombre, especie, raza o color..."
        // Valor actual del buscador.
        value={filtro}
        // Actualiza el filtro al escribir.
        onChangeText={setFiltro}
        // Sin autocorrección ni mayúsculas automáticas.
        autoCorrect={false}
        autoCapitalize="none"
        // En iOS muestra una "x" para borrar el texto.
        clearButtonMode="while-editing"
      />

      {/* Si no hay pacientes muestra un aviso; si hay, muestra cuántos coinciden. */}
      {pacientes.length === 0 ? (
        // Aviso de lista vacía.
        <Text style={styles.noPacientes}>No hay pacientes registrados</Text>
      ) : (
        // Contador, por ejemplo "3 de 10 paciente(s)".
        <Text style={styles.resultadosTexto}>
          {pacientesFiltrados.length} de {pacientes.length} paciente(s)
        </Text>
      )}

      {/* Formulario de edición: solo se muestra cuando se está editando un paciente */}
      {/* Solo se muestra si hay un paciente en edición. */}
      {editandoId && (
        // Caja del formulario.
        <View style={styles.formContainer}>
          {/* Título del formulario. */}
          <Text style={styles.formTitle}>Editar Paciente</Text>
          {/* Campo del nombre (obligatorio). */}
          <TextInput
            style={styles.input}
            placeholder="Nombre de la mascota *"
            value={nombre}
            onChangeText={setNombre}
          />
          {/* Campo de la especie (obligatorio). */}
          <TextInput
            style={styles.input}
            placeholder="Especie *"
            value={especie}
            onChangeText={setEspecie}
          />
          {/* Campo de la raza. */}
          <TextInput
            style={styles.input}
            placeholder="Raza"
            value={raza}
            onChangeText={setRaza}
          />
          {/* Campo del color. */}
          <TextInput
            style={styles.input}
            placeholder="Color"
            value={color}
            onChangeText={setColor}
          />
          {/* Campo de la edad (teclado numérico). */}
          <TextInput
            style={styles.input}
            placeholder="Edad (a?os)"
            value={edad}
            onChangeText={setEdad}
            keyboardType="numeric"
          />
          {/* Campo del dueño. */}
          <TextInput
            style={styles.input}
            placeholder="Due?o"
            value={dueno}
            onChangeText={setDueno}
          />
          {/* Campo de la dirección. */}
          <TextInput
            style={styles.input}
            placeholder="Direcci�un"
            value={direccion}
            onChangeText={setDireccion}
          />
          {/* Campo de la latitud (teclado numérico). */}
          <TextInput
            style={styles.input}
            placeholder="Latitud"
            value={latitud}
            onChangeText={setLatitud}
            keyboardType="numeric"
          />
          {/* Campo de la longitud (teclado numérico). */}
          <TextInput
            style={styles.input}
            placeholder="Longitud"
            value={longitud}
            onChangeText={setLongitud}
            keyboardType="numeric"
          />
          {/* Botón que guarda los cambios. */}
          <Button mode="contained" onPress={guardarEdicion} style={styles.botonGuardar}>
            Guardar Cambios
          </Button>
        </View>
      )}
    </View>
  );

  // Lista de pacientes; al tocar uno se abre su historial.
  return (
    // Lista eficiente que solo dibuja lo visible en pantalla.
    <FlatList
      // Estilo de la lista.
      style={styles.container}
      // Márgenes del contenido según la pantalla.
      contentContainerStyle={[anchoContenido, styles.scrollContent, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
        paddingHorizontal: 20,
      }]}
      // Datos: los pacientes filtrados.
      data={pacientesFiltrados}
      // Vuelve a dibujar cuando cambia el filtro.
      extraData={filtro}
      // Clave única de cada paciente.
      keyExtractor={(item) => item.id}
      // Permite tocar botones con el teclado abierto.
      keyboardShouldPersistTaps="handled"
      // Ajusta el contenido cuando aparece el teclado (iOS).
      automaticallyAdjustKeyboardInsets
      // La cabecera va arriba de la lista.
      ListHeaderComponent={listHeader}
      // Cómo se dibuja cada paciente.
      renderItem={({ item }) => (
        // Tarjeta del paciente.
        <View style={styles.pacienteCard}>
          {/* Al tocar los datos se abre el historial de ese paciente. */}
          <TouchableOpacity onPress={() => router.push(`/historial?nombre=${encodeURIComponent(item.nombre)}`)}>
            {/* Nombre. */}
            <Text style={styles.pacienteNombre}>{item.nombre}</Text>
            {/* Especie y raza. */}
            <Text style={styles.pacienteInfo}>{item.especie} - {item.raza}</Text>
            {/* Color y edad. */}
            <Text style={styles.pacienteInfo}>Color: {item.color} | Edad: {item.edad} años</Text>
          </TouchableOpacity>
          {/* Botón para editar el paciente. */}
          <Button
            mode="contained"
            onPress={() => iniciarEdicion(item)}
            style={styles.botonEditar}
            icon="pencil"
          >
            Editar Paciente
          </Button>
          {/* Botón rojo para eliminar el paciente. */}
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
      // Mensaje si la búsqueda no encuentra pacientes.
      ListEmptyComponent={<Text style={styles.noResults}>No se encontraron pacientes</Text>}
    />
  );
}

// Estilos de la pantalla.
const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Transparente: el color de fondo lo pone el layout (botón de paleta).
    backgroundColor: 'transparent',
  },
  scrollContent: {
    flexGrow: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: fs(16),
    color: '#5e5d62',
  },
  title: {
    fontSize: fs(24),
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
    fontSize: fs(18),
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
    fontSize: fs(18),
    fontWeight: 'bold',
    color: '#570707',
  },
  pacienteInfo: {
    fontSize: fs(14),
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
    fontSize: fs(16),
  },
  noResults: {
    textAlign: 'center',
    color: '#999',
    marginTop: 30,
  },
  resultadosTexto: {
    color: '#5e5d62',
    marginBottom: 10,
    fontSize: fs(13),
  },
});
