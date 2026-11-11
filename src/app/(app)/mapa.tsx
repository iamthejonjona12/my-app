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
import MapView, { Marker, Callout, UrlTile } from 'react-native-maps';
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

export default function Mapa() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filtro, setFiltro] = useState('');
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [cargando, setCargando] = useState(true);
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState<Paciente | null>(null);
  const [mapRegion, setMapRegion] = useState({
    latitude: -16.5,
    longitude: -68.15,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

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

  const seleccionarPaciente = (paciente: Paciente) => {
    if (!paciente.latitud || !paciente.longitud) {
      Alert.alert(
        'Sin ubicación',
        'Este paciente no tiene coordenadas guardadas. Agrega una ubicación desde Consulta.'
      );
      return;
    }
    setPacienteSeleccionado(paciente);
    setMapRegion({
      latitude: paciente.latitud,
      longitude: paciente.longitud,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    });
  };

  const limpiarSeleccion = () => {
    setPacienteSeleccionado(null);
    setMapRegion({
      latitude: -16.5,
      longitude: -68.15,
      latitudeDelta: 0.05,
      longitudeDelta: 0.05,
    });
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

      <MapView
        style={styles.map}
        initialRegion={mapRegion}
        showsUserLocation={true}
        showsCompass={true}
        onRegionChange={(region) => setMapRegion(region)}
      >
        <UrlTile
          urlTemplate="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maximumZ={19}
        />
        {pacientesFiltrados.map((p) => (
          !p.latitud || !p.longitud ? null : (
            <Marker
              key={p.id}
              coordinate={{ latitude: p.latitud, longitude: p.longitud }}
              title={p.nombre}
              onPress={() => seleccionarPaciente(p)}
            >
              <Callout style={styles.callout}>
                <Text style={styles.calloutTitle}>{p.nombre}</Text>
                <Text style={styles.calloutText}>
                  {p.dueno ? `Dueño: ${p.dueno}` : 'Sin dueño'}
                </Text>
                <Text style={styles.calloutText}>
                  {p.especie} {p.raza ? `- ${p.raza}` : ''}
                </Text>
              </Callout>
            </Marker>
          )
        ))}
      </MapView>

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
  map: {
    flex: 3,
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
  callout: {
    width: 200,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1f2937',
  },
  calloutText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 2,
  },
});
