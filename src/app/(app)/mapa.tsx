import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Button } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { ref, onValue, off } from 'firebase/database';
import database from '../../firebaseConfig';

interface Paciente {
  id: string;
  nombre: string;
  especie: string;
  raza: string;
  color: string;
  edad: number;
  dueno?: string;
  latitud?: number;
  longitud?: number;
  direccion?: string;
}

const GEOAPIFY_API_KEY = "bea5b306af5e4eaba5d5b13d8d90cf66";

export default function Mapa() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filtro, setFiltro] = useState('');
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState<Paciente | null>(null);
  const [mapCenter, setMapCenter] = useState({ lat: -16.5, lon: -68.15, zoom: 13 });

  useEffect(() => {
    const pacientesRef = ref(database, 'pacientes');
    const suscripcion = onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: Paciente[] = Object.keys(data).map((key) => ({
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
        setPacientes(lista);
      } else {
        setPacientes([]);
      }
      setCargando(false);
    });

    return () => off(pacientesRef);
  }, []);

  const pacientesFiltrados = useMemo(() => {
    if (!filtro.trim()) return pacientes;
    const texto = filtro.toLowerCase();
    return pacientes.filter(
      (p) =>
        p.nombre.toLowerCase().includes(texto) ||
        (p.dueno || '').toLowerCase().includes(texto) ||
        p.especie.toLowerCase().includes(texto)
    );
  }, [pacientes, filtro]);

  const pacientesConUbicacion = pacientesFiltrados.filter((p) => p.latitud && p.longitud);

  const seleccionarPaciente = (paciente: Paciente) => {
    if (!paciente.latitud || !paciente.longitud) {
      Alert.alert(
        'Sin ubicación',
        'Este paciente no tiene coordenadas guardadas. Agrega una ubicación desde Consulta.'
      );
      return;
    }
    setPacienteSeleccionado(paciente);
    setMapCenter({
      lat: paciente.latitud,
      lon: paciente.longitud,
      zoom: 15,
    });
  };

  const limpiarSeleccion = () => {
    setPacienteSeleccionado(null);
    setMapCenter({ lat: -16.5, lon: -68.15, zoom: 13 });
  };

  const [mapaGeoapifyCaido, setMapaGeoapifyCaido] = useState(false);

  const obtenerUriMapa = () => {
    if (mapaGeoapifyCaido) {
      if (pacienteSeleccionado?.latitud && pacienteSeleccionado?.longitud) {
        return `https://www.openstreetmap.org/#map=${mapCenter.zoom}/${pacienteSeleccionado.latitud}/${pacienteSeleccionado.longitud}`;
      }
      return `https://www.openstreetmap.org/#map=${mapCenter.zoom}/${mapCenter.lat}/${mapCenter.lon}`;
    }
    if (pacienteSeleccionado?.latitud && pacienteSeleccionado?.longitud) {
      const nombre = encodeURIComponent(pacienteSeleccionado.nombre || 'Paciente');
      return `https://maps.geoapify.com/embed.html?apiKey=${GEOAPIFY_API_KEY}&style=osm-bright&center=${pacienteSeleccionado.longitud},${pacienteSeleccionado.latitud}&zoom=${mapCenter.zoom}&marker=${pacienteSeleccionado.longitud},${pacienteSeleccionado.latitud};${nombre}`;
    }
    return `https://maps.geoapify.com/embed.html?apiKey=${GEOAPIFY_API_KEY}&style=osm-bright&center=${mapCenter.lon},${mapCenter.lat}&zoom=${mapCenter.zoom}&marker=${mapCenter.lon},${mapCenter.lat};Ubicación`;
  };

  const onWebViewError = () => {
    setMapaGeoapifyCaido(true);
  };

  if (cargando) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#570707" />
        <Text style={styles.loadingText}>Cargando mapa...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.btnBack}>
          <Ionicons name="arrow-back-outline" size={24} color="#570707" />
        </TouchableOpacity>
        <Text style={styles.title}>Mapa de Pacientes</Text>
        <TouchableOpacity onPress={limpiarSeleccion} style={styles.btnClear}>
          <Ionicons name="close-outline" size={20} color="#570707" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar dueño, mascota o especie..."
          placeholderTextColor="#6b7280"
          value={filtro}
          onChangeText={setFiltro}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <TouchableOpacity style={styles.btnSearch} onPress={() => {}}>
          <Ionicons name="search-outline" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={styles.mapViewContainer}>
        <WebView
          originWhitelist={['*']}
          source={{ uri: obtenerUriMapa() }}
          style={styles.map}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          onError={onWebViewError}
        />
      </View>

      {pacienteSeleccionado && (
        <View style={styles.infoCard}>
          <TouchableOpacity onPress={limpiarSeleccion} style={styles.btnCloseInfo}>
            <Ionicons name="close-outline" size={20} color="#570707" />
          </TouchableOpacity>
          <Text style={styles.pacienteNombre}>{pacienteSeleccionado.nombre}</Text>
          <Text style={styles.pacienteSubtitle}>
            {pacienteSeleccionado.dueno ? `Dueño: ${pacienteSeleccionado.dueno}` : 'Sin dueño'}
          </Text>
          <Text style={styles.pacienteSubtitle}>
            {pacienteSeleccionado.especie} {pacienteSeleccionado.raza ? `- ${pacienteSeleccionado.raza}` : ''}
          </Text>
          {pacienteSeleccionado.direccion && (
            <Text style={styles.pacienteSubtitle}>{pacienteSeleccionado.direccion}</Text>
          )}
        </View>
      )}

      <View style={styles.listContainer}>
        <Text style={styles.listTitle}>
          Pacientes en el mapa ({pacientesFiltrados.length})
        </Text>
        <View style={styles.listScroll}>
          {pacientesFiltrados.length === 0 ? (
            <Text style={styles.emptyText}>No hay pacientes registrados</Text>
          ) : (
            pacientesFiltrados.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.listItem,
                  pacienteSeleccionado?.id === p.id && styles.listItemSelected,
                ]}
                onPress={() => seleccionarPaciente(p)}
              >
                <View style={styles.listItemInfo}>
                  <Text style={styles.listItemName}>{p.nombre}</Text>
                  <Text style={styles.listItemSubtitle}>
                    {p.dueno ? `Dueño: ${p.dueno}` : 'Sin dueño registrado'}
                  </Text>
                  <Text style={styles.listItemSubtitle}>
                    {p.especie} {p.raza ? `- ${p.raza}` : ''}
                  </Text>
                  {p.latitud && p.longitud ? (
                    <Text style={styles.listItemCoords}>
                      {p.latitud.toFixed(4)}, {p.longitud.toFixed(4)}
                    </Text>
                  ) : (
                    <Text style={styles.listItemNoCoords}>Sin ubicación</Text>
                  )}
                </View>
              </TouchableOpacity>
            ))
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f8ff',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 12,
    color: '#570707',
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
  btnBack: {
    padding: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1f2937',
  },
  btnClear: {
    padding: 6,
  },
  searchRow: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 8,
    padding: 10,
    marginRight: 8,
    backgroundColor: '#f9fafb',
    color: '#111827',
    fontSize: 14,
  },
  btnSearch: {
    backgroundColor: '#0dd9ef',
    borderRadius: 8,
    padding: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapViewContainer: {
    flex: 3,
    backgroundColor: '#e0e0e0',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  map: {
    flex: 1,
  },
  infoCard: {
    backgroundColor: '#fff',
    padding: 16,
    margin: 12,
    borderRadius: 12,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  btnCloseInfo: {
    position: 'absolute',
    top: 8,
    right: 8,
    padding: 6,
  },
  pacienteNombre: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1f2937',
    marginBottom: 6,
  },
  pacienteSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginBottom: 2,
  },
  listContainer: {
    flex: 2,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
  },
  listTitle: {
    padding: 12,
    fontSize: 16,
    fontWeight: '700',
    color: '#374151',
  },
  listScroll: {
    maxHeight: 300,
  },
  emptyText: {
    padding: 20,
    textAlign: 'center',
    color: '#6b7280',
    fontSize: 14,
  },
  listItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  listItemSelected: {
    backgroundColor: '#e0f7fe',
  },
  listItemInfo: {
  },
  listItemName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  listItemSubtitle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 2,
  },
  listItemCoords: {
    fontSize: 12,
    color: '#059669',
    fontWeight: '600',
    marginTop: 4,
  },
  listItemNoCoords: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 4,
  },
});
