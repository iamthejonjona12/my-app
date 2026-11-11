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
}

export default function Mapa() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [filtro, setFiltro] = useState('');
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [cargando, setCargando] = useState(true);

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

  if (cargando) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#570707" />
        <Text style={styles.loadingText}>Cargando...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.btnBack}>
          <Ionicons name="arrow-back-outline" size={24} color="#570707" />
        </TouchableOpacity>
        <Text style={styles.title}>Mapa</Text>
        <TouchableOpacity style={styles.btnClear} onPress={() => setFiltro('')}>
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
      </View>

      <View style={styles.listContainer}>
        <Text style={styles.listTitle}>
          Pacientes ({pacientesFiltrados.length})
        </Text>
        <View style={styles.listScroll}>
          {pacientesFiltrados.length === 0 ? (
            <Text style={styles.emptyText}>No hay pacientes registrados</Text>
          ) : (
            pacientesFiltrados.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.listItem}
                onPress={() => router.push(`/pacientes/${p.id}` as any)}
              >
                <View style={styles.listItemInfo}>
                  <Text style={styles.listItemName}>{p.nombre}</Text>
                  <Text style={styles.listItemSubtitle}>
                    {p.dueno ? `Dueño: ${p.dueno}` : 'Sin dueño registrado'}
                  </Text>
                  <Text style={styles.listItemSubtitle}>
                    {p.especie} {p.raza ? `- ${p.raza}` : ''}
                  </Text>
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
    backgroundColor: '#f9fafb',
    color: '#111827',
    fontSize: 14,
  },
  listContainer: {
    flex: 1,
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
});
