import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import React, { useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ref, onValue, off } from 'firebase/database';
import { database } from '../../firebaseConfig';
import { listarArchivos } from '../../lib/multimedia-storage';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface Paciente {
  id: string;
  nombre: string;
  especie: string;
}

interface Consulta {
  id: string;
  nombreMascota: string;
  motivoConsulta: string;
  fecha: string;
  timestamp: number;
}

interface Reserva {
  id: string;
  mascota: string;
  dueno: string;
  fecha: string;
  hora: string;
  servicio: string;
}

const parseFechaReserva = (fecha: string, hora: string): Date | null => {
  const [dia, mes, anio] = (fecha || '').split('/').map(Number);
  if (!dia || !mes || !anio) return null;
  const [hh, mm] = (hora || '00:00').split(':').map(Number);
  return new Date(anio, mes - 1, dia, hh || 0, mm || 0);
};

function StatCard({
  icon,
  color,
  label,
  value,
  onPress,
}: {
  icon: IconName;
  color: string;
  label: string;
  value: number;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.statCard} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.statIcon, { backgroundColor: `${color}1f` }]}>
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

export default function Index() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [consultas, setConsultas] = useState<Consulta[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [fotosCount, setFotosCount] = useState(0);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const pacientesRef = ref(database, 'pacientes');
    onValue(pacientesRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: Paciente[] = Object.keys(data).map((key) => ({
          id: key,
          nombre: data[key].nombre || 'Sin nombre',
          especie: data[key].especie || '',
        }));
        lista.sort((a, b) => a.nombre.localeCompare(b.nombre));
        setPacientes(lista);
      } else {
        setPacientes([]);
      }
      setCargando(false);
    });

    return () => {
      off(pacientesRef);
    };
  }, []);

  useEffect(() => {
    const consultasRef = ref(database, 'consultas');
    onValue(consultasRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: Consulta[] = Object.keys(data).map((key) => ({
          id: key,
          nombreMascota: data[key].nombreMascota || 'Sin nombre',
          motivoConsulta: data[key].motivoConsulta || '',
          fecha: data[key].fecha || '',
          timestamp: data[key].timestamp || 0,
        }));
        setConsultas(lista);
      } else {
        setConsultas([]);
      }
    });

    return () => {
      off(consultasRef);
    };
  }, []);

  useEffect(() => {
    const reservasRef = ref(database, 'reservas');
    onValue(reservasRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        const lista: Reserva[] = Object.keys(data).map((key) => ({
          id: key,
          mascota: data[key].mascota || 'Sin nombre',
          dueno: data[key]['due帽o'] || data[key].dueno || '',
          fecha: data[key].fecha || '',
          hora: data[key].hora || '',
          servicio: data[key].servicio || '',
        }));
        setReservas(lista);
      } else {
        setReservas([]);
      }
    });

    return () => {
      off(reservasRef);
    };
  }, []);

  useEffect(() => {
    let activo = true;
    const cargarFotos = async () => {
      try {
        const lista = await listarArchivos('', 0);
        if (activo) setFotosCount(lista.length);
      } catch {
        if (activo) setFotosCount(0);
      }
    };
    cargarFotos();
    return () => {
      activo = false;
    };
  }, []);

  const hora = new Date().getHours();
  const saludo = hora < 12 ? 'Buenos d铆as' : hora < 19 ? 'Buenas tardes' : 'Buenas noches';
  const hoy = new Date().toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

  const proximas = useMemo(() => {
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    return reservas
      .map((r) => ({ ...r, inicio: parseFechaReserva(r.fecha, r.hora) }))
      .filter((r) => r.inicio !== null && r.inicio.getTime() >= inicioHoy.getTime())
      .sort((a, b) => a.inicio!.getTime() - b.inicio!.getTime())
      .slice(0, 3);
  }, [reservas]);

  const ultimasConsultas = useMemo(
    () => [...consultas].sort((a, b) => b.timestamp - a.timestamp).slice(0, 4),
    [consultas]
  );

  if (cargando) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color="#570707" />
        <Text style={styles.loadingText}>Cargando panel...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 80 + insets.bottom,
      }]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.hero}>
        <View style={styles.heroGlowOne} />
        <View style={styles.heroGlowTwo} />

        <View style={styles.heroTopRow}>
          <View style={styles.heroTextWrap}>
            <Text style={styles.heroGreeting}>{saludo}</Text>
            <Text style={styles.heroTitle}>Panel de control</Text>
            <Text style={styles.heroDate}>{hoy}</Text>
          </View>
          <View style={styles.heroLogo}>
            <Text style={styles.heroLogoText}>M</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.heroButton}
          onPress={() => router.push('/consulta')}
          activeOpacity={0.85}
        >
          <Ionicons name="add-circle-outline" size={18} color="#570707" />
          <Text style={styles.heroButtonText}>Nueva consulta</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          icon="paw-outline"
          color="#0dd9ef"
          label="Pacientes"
          value={pacientes.length}
          onPress={() => router.push('/pacientes')}
        />
        <StatCard
          icon="document-text-outline"
          color="#bd1849"
          label="Consultas"
          value={consultas.length}
          onPress={() => router.push('/consulta')}
        />
        <StatCard
          icon="calendar-outline"
          color="#570707"
          label="Reservas"
          value={reservas.length}
          onPress={() => router.push('/reservas')}
        />
        <StatCard
          icon="images-outline"
          color="#f5a623"
          label="Fotos"
          value={fotosCount}
          onPress={() => router.push('/multimedia')}
        />
      </View>

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitleInline}>Pr贸ximas reservas</Text>
        <TouchableOpacity onPress={() => router.push('/reservas')} activeOpacity={0.7}>
          <Text style={styles.sectionLink}>Ver todas</Text>
        </TouchableOpacity>
      </View>

      {proximas.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="calendar-clear-outline" size={22} color="#b8bfcc" />
          <Text style={styles.emptyCardText}>No hay reservas pr贸ximas</Text>
        </View>
      ) : (
        proximas.map((r) => (
          <TouchableOpacity
            key={r.id}
            style={styles.reservaCard}
            onPress={() => router.push('/reservas')}
            activeOpacity={0.85}
          >
            <View style={styles.reservaIcon}>
              <Ionicons name="calendar-outline" size={20} color="#570707" />
            </View>
            <View style={styles.reservaInfo}>
              <Text style={styles.reservaMascota}>{r.mascota}</Text>
              <Text style={styles.reservaDetalle}>
                {r.fecha} 路 {r.hora}
                {r.servicio ? ` 路 ${r.servicio}` : ''}
              </Text>
              {r.dueno ? <Text style={styles.reservaDueno}>Due帽o: {r.dueno}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color="#c2c8d4" />
          </TouchableOpacity>
        ))
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitleInline}>胹ltimas consultas</Text>
        <TouchableOpacity onPress={() => router.push('/pacientes')} activeOpacity={0.7}>
          <Text style={styles.sectionLink}>Ver pacientes</Text>
        </TouchableOpacity>
      </View>

      {ultimasConsultas.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="document-text-outline" size={22} color="#b8bfcc" />
          <Text style={styles.emptyCardText}>A煤n no hay consultas registradas</Text>
        </View>
      ) : (
        ultimasConsultas.map((c) => (
          <TouchableOpacity
            key={c.id}
            style={styles.consultaCard}
            onPress={() =>
              router.push({
                pathname: '/historial',
                params: { nombre: c.nombreMascota },
              })
            }
            activeOpacity={0.85}
          >
            <View style={styles.consultaAvatar}>
              <Ionicons name="paw" size={18} color="#fff" />
            </View>
            <View style={styles.consultaInfo}>
              <Text style={styles.consultaMascota}>{c.nombreMascota}</Text>
              <Text style={styles.consultaMotivo} numberOfLines={1}>
                {c.motivoConsulta || 'Consulta sin motivo registrado'}
              </Text>
            </View>
            <View style={styles.consultaFechaWrap}>
              <Text style={styles.consultaFecha}>{c.fecha || 'Sin fecha'}</Text>
              <Ionicons name="chevron-forward" size={16} color="#c2c8d4" />
            </View>
          </TouchableOpacity>
        ))
      )}

      <Text style={styles.sectionTitle}>Accesos r谩pidos</Text>
      <View style={styles.quickGrid}>
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/consulta')}
          activeOpacity={0.85}
        >
          <Ionicons name="create-outline" size={22} color="#bd1849" />
          <Text style={styles.quickText}>Consulta</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/pacientes')}
          activeOpacity={0.85}
        >
          <Ionicons name="people-outline" size={22} color="#0dd9ef" />
          <Text style={styles.quickText}>Pacientes</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/reservas')}
          activeOpacity={0.85}
        >
          <Ionicons name="calendar-outline" size={22} color="#570707" />
          <Text style={styles.quickText}>Reservas</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickItem}
          onPress={() => router.push('/multimedia')}
          activeOpacity={0.85}
        >
          <Ionicons name="images-outline" size={22} color="#f5a623" />
          <Text style={styles.quickText}>Multimedia</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f6fb',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#5e5d62',
  },
  content: {
    paddingHorizontal: 20,
  },
  hero: {
    backgroundColor: '#570707',
    borderRadius: 24,
    padding: 22,
    overflow: 'hidden',
    shadowColor: '#570707',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.28,
    shadowRadius: 20,
    elevation: 8,
  },
  heroGlowOne: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(13, 217, 239, 0.22)',
    top: -70,
    right: -50,
  },
  heroGlowTwo: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    bottom: -60,
    left: -30,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  heroTextWrap: {
    flex: 1,
  },
  heroGreeting: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.78)',
    fontWeight: '600',
  },
  heroTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    marginTop: 4,
  },
  heroDate: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.68)',
    marginTop: 6,
    textTransform: 'capitalize',
  },
  heroLogo: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroLogoText: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
  },
  heroButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 20,
  },
  heroButtonText: {
    color: '#570707',
    fontWeight: '700',
    fontSize: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 18,
    rowGap: 12,
  },
  statCard: {
    width: '48%',
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 16,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1f2937',
  },
  statLabel: {
    fontSize: 13,
    color: '#7a808c',
    fontWeight: '600',
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1f2937',
    marginTop: 26,
    marginBottom: 12,
  },
  sectionTitleInline: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1f2937',
  },
  sectionLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#bd1849',
  },
  emptyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
  },
  emptyCardText: {
    fontSize: 14,
    color: '#9aa0ab',
  },
  reservaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  reservaIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#f2e9ea',
    alignItems: 'center',
    justifyContent: 'center',
  },
  reservaInfo: {
    flex: 1,
  },
  reservaMascota: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
  },
  reservaDetalle: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 3,
  },
  reservaDueno: {
    fontSize: 12,
    color: '#9aa0ab',
    marginTop: 2,
  },
  consultaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  consultaAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0dd9ef',
    alignItems: 'center',
    justifyContent: 'center',
  },
  consultaInfo: {
    flex: 1,
  },
  consultaMascota: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1f2937',
  },
  consultaMotivo: {
    fontSize: 13,
    color: '#6b7280',
    marginTop: 3,
  },
  consultaFechaWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  consultaFecha: {
    fontSize: 12,
    color: '#9aa0ab',
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  quickItem: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    shadowColor: '#1f2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  quickText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#3b4250',
  },
});
