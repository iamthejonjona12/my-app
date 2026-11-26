// Pantalla de inicio (panel de control): agenda de hoy, indicadores, actividad de la semana,
// especies atendidas, próximas reservas, últimas consultas y accesos rápidos.

// Tamaño de letra y ancho máximo adaptados a la pantalla.
import { fs, anchoContenido } from '@/constants/responsive';
// Componentes de React Native que usa la pantalla.
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
// Importa React y los hooks de efecto, memoria y estado.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
// Animaciones de entrada.
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
// Hook que da los márgenes seguros de la pantalla (notch, barra inferior).
import { useSafeAreaInsets } from 'react-native-safe-area-context';
// Iconos de Ionicons.
import { Ionicons } from '@expo/vector-icons';
// Hook para navegar entre pantallas.
import { useFocusEffect, useRouter } from 'expo-router';
// Funciones de Firebase para leer datos en tiempo real.
import { ref, onValue, off } from 'firebase/database';
// Instancia de la base de datos.
import { database } from '../../firebaseConfig';
// Función para listar los archivos de Supabase.
import { listarArchivos } from '../../lib/multimedia-storage';
// Función que arma la ruta de datos de la cuenta.
import { rutaCuenta } from '../../lib/account-paths';
// Hook de la sesión.
import { useAuth } from '../../context/auth-context';
// Reconoce la especie aunque esté escrita de otra forma ("perro", "Canino"...).
import { especieDelCatalogo } from '../../constants/razas';

// Tipo con los nombres de iconos válidos de Ionicons.
type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Paleta del panel ----------
const C = {
  granate: '#570707',
  granateOscuro: '#2a0303',
  vino: '#7a0f1c',
  rosa: '#bd1849',
  turquesa: '#0dd9ef',
  ambar: '#f5a623',
  violeta: '#6d5bd0',
  tinta: '#111827',
  texto: '#374151',
  suave: '#6b7280',
  tenue: '#9ca3af',
  linea: '#eef0f3',
  tarjeta: '#ffffff',
};

// Sombra suave y elegante para las tarjetas (iOS, Android y web).
const SOMBRA: ViewStyle = {
  boxShadow: '0px 10px 24px rgba(17, 24, 39, 0.07), 0px 2px 6px rgba(17, 24, 39, 0.04)',
};

// Tipos de datos que se leen de Firebase.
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

// Convierte la fecha "dd/mm/aaaa" y la hora "hh:mm" de una reserva en un objeto Date.
const parseFechaReserva = (fecha: string, hora: string): Date | null => {
  const [dia, mes, anio] = (fecha || '').split('/').map(Number);
  if (!dia || !mes || !anio) return null;
  const [hh, mm] = (hora || '00:00').split(':').map(Number);
  return new Date(anio, mes - 1, dia, hh || 0, mm || 0);
};

// Fecha de una consulta: usa el timestamp y, si no hay, la fecha "dd/mm/aaaa".
const fechaDeConsulta = (c: Consulta): Date | null => {
  if (c.timestamp) return new Date(c.timestamp);
  return parseFechaReserva(c.fecha, '00:00');
};

// Compara si dos fechas son el mismo día.
const mismoDia = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

// Texto relativo: "Hoy", "Mañana", "en 3 días"...
const diaRelativo = (d: Date) => {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const dia = new Date(d);
  dia.setHours(0, 0, 0, 0);
  const diff = Math.round((dia.getTime() - hoy.getTime()) / 86400000);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Mañana';
  if (diff === -1) return 'Ayer';
  if (diff > 1 && diff < 7) return `En ${diff} días`;
  if (diff < -1 && diff > -7) return `Hace ${-diff} días`;
  return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};

// Cuánto falta para una cita: "en 45 min", "en 2 h", "ahora".
const faltaPara = (d: Date) => {
  const min = Math.round((d.getTime() - Date.now()) / 60000);
  if (min <= 0) return 'Ahora';
  if (min < 60) return `en ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `en ${h} h${min % 60 ? ` ${min % 60} min` : ''}`;
  return diaRelativo(d);
};

// Color estable por nombre (para los avatares).
const COLORES_AVATAR = ['#bd1849', '#0ea5b7', '#6d5bd0', '#e07a1f', '#2f9e6b', '#7a0f1c'];
const colorDeNombre = (nombre: string) => {
  let h = 0;
  for (const ch of nombre) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORES_AVATAR[h % COLORES_AVATAR.length];
};

// Color de cada especie en la barra de distribución.
const COLOR_ESPECIE: Record<string, string> = {
  Perro: '#bd1849',
  Gato: '#0ea5b7',
  Ave: '#e0a21f',
  Conejo: '#6d5bd0',
  Bovino: '#7a5a3a',
  Caballo: '#a0522d',
  'Camélido': '#d9822b',
};
const COLOR_OTRAS = '#c7cbd3';

// Botón con efecto de "presión" (se achica un poco al tocarlo).
function Toque({
  onPress,
  style,
  children,
}: {
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [style, pressed && { transform: [{ scale: 0.97 }], opacity: 0.92 }]}
    >
      {children}
    </Pressable>
  );
}

// Tarjeta de indicador: icono con degradado, número grande, etiqueta y dato extra.
function Indicador({
  icon,
  colores,
  valor,
  etiqueta,
  extra,
  onPress,
  ancho,
}: {
  icon: IconName;
  colores: [string, string];
  valor: number;
  etiqueta: string;
  extra: string;
  onPress: () => void;
  ancho: ViewStyle['width'];
}) {
  return (
    <Toque onPress={onPress} style={[styles.kpi, SOMBRA, { width: ancho }]}>
      <View style={styles.kpiTop}>
        <View
          style={[
            styles.kpiIcon,
            {
              backgroundColor: colores[0],
              backgroundImage: `linear-gradient(135deg, ${colores[0]}, ${colores[1]})`,
            },
          ]}
        >
          <Ionicons name={icon} size={18} color="#fff" />
        </View>
        <Ionicons name="arrow-forward" size={16} color={C.tenue} />
      </View>
      <Text style={styles.kpiValor}>{valor}</Text>
      <Text style={styles.kpiEtiqueta}>{etiqueta}</Text>
      <Text style={[styles.kpiExtra, { color: colores[1] }]} numberOfLines={1}>
        {extra}
      </Text>
    </Toque>
  );
}

// Encabezado de sección con enlace opcional a la derecha.
function Seccion({ titulo, enlace, onEnlace }: { titulo: string; enlace?: string; onEnlace?: () => void }) {
  return (
    <View style={styles.seccion}>
      <Text style={styles.seccionTitulo}>{titulo}</Text>
      {enlace && onEnlace ? (
        <Pressable onPress={onEnlace} hitSlop={8} style={styles.seccionEnlace}>
          <Text style={styles.seccionEnlaceTexto}>{enlace}</Text>
          <Ionicons name="chevron-forward" size={14} color={C.rosa} />
        </Pressable>
      ) : null}
    </View>
  );
}

// Componente de la pantalla de inicio.
export default function Index() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { user } = useAuth();
  const cuenta = user?.uid;
  // En pantallas anchas (tablet/web) los indicadores van en una sola fila de 4.
  const anchoKpi = width >= 700 ? '23.5%' : '48.5%';

  // Datos que se muestran en el panel.
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [consultas, setConsultas] = useState<Consulta[]>([]);
  const [reservas, setReservas] = useState<Reserva[]>([]);
  const [fotosCount, setFotosCount] = useState(0);
  const [cargando, setCargando] = useState(true);

  // Escucha los pacientes de la cuenta en Firebase.
  useEffect(() => {
    const pacientesRef = ref(database, rutaCuenta(cuenta, 'pacientes'));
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
    return () => off(pacientesRef);
  }, [cuenta]);

  // Escucha las consultas de la cuenta en Firebase.
  useEffect(() => {
    const consultasRef = ref(database, rutaCuenta(cuenta, 'consultas'));
    onValue(consultasRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setConsultas(
          Object.keys(data).map((key) => ({
            id: key,
            nombreMascota: data[key].nombreMascota || 'Sin nombre',
            motivoConsulta: data[key].motivoConsulta || '',
            fecha: data[key].fecha || '',
            timestamp: data[key].timestamp || 0,
          }))
        );
      } else {
        setConsultas([]);
      }
    });
    return () => off(consultasRef);
  }, [cuenta]);

  // Escucha las reservas de la cuenta en Firebase (acepta "dueño" o "dueno").
  useEffect(() => {
    const reservasRef = ref(database, rutaCuenta(cuenta, 'reservas'));
    onValue(reservasRef, (snapshot) => {
      const data = snapshot.val();
      if (data) {
        setReservas(
          Object.keys(data).map((key) => ({
            id: key,
            mascota: data[key].mascota || 'Sin nombre',
            dueno: data[key]['dueño'] || data[key].dueno || '',
            fecha: data[key].fecha || '',
            hora: data[key].hora || '',
            servicio: data[key].servicio || '',
          }))
        );
      } else {
        setReservas([]);
      }
    });
    return () => off(reservasRef);
  }, [cuenta]);

  // Cuenta los archivos de Supabase cada vez que se vuelve a esta pantalla.
  useFocusEffect(
    useCallback(() => {
      let activo = true;
      listarArchivos('', 0)
        .then((lista) => activo && setFotosCount(lista.length))
        .catch((error) => {
          console.error('Error al contar las fotos:', error);
          if (activo) setFotosCount(0);
        });
      return () => {
        activo = false;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cuenta])
  );

  // ---------- Datos calculados ----------
  const ahora = new Date();
  const horaDelDia = ahora.getHours();
  const saludo = horaDelDia < 12 ? 'Buenos días' : horaDelDia < 19 ? 'Buenas tardes' : 'Buenas noches';
  const iconoSaludo: IconName = horaDelDia < 12 ? 'sunny' : horaDelDia < 19 ? 'partly-sunny' : 'moon';
  const hoyTexto = ahora.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  // Primer nombre del usuario (o la parte del correo antes de @).
  const nombreUsuario = (user?.displayName || user?.email?.split('@')[0] || '').trim().split(/\s+/)[0];

  // Reservas con su fecha, de hoy en adelante, ordenadas.
  const proximas = useMemo(() => {
    const inicioHoy = new Date();
    inicioHoy.setHours(0, 0, 0, 0);
    return reservas
      .map((r) => ({ ...r, inicio: parseFechaReserva(r.fecha, r.hora) }))
      .filter((r): r is Reserva & { inicio: Date } => r.inicio !== null && r.inicio.getTime() >= inicioHoy.getTime())
      .sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  }, [reservas]);

  const citasHoy = proximas.filter((r) => mismoDia(r.inicio, ahora));
  // Siguiente cita que aún no pasó.
  const siguiente = proximas.find((r) => r.inicio.getTime() >= ahora.getTime() - 15 * 60000) ?? null;

  // Últimas consultas (más recientes primero).
  const ultimasConsultas = useMemo(
    () => [...consultas].sort((a, b) => b.timestamp - a.timestamp).slice(0, 4),
    [consultas]
  );

  // Consultas de este mes.
  const consultasMes = consultas.filter((c) => {
    const d = fechaDeConsulta(c);
    return d && d.getMonth() === ahora.getMonth() && d.getFullYear() === ahora.getFullYear();
  }).length;

  // Actividad de los últimos 7 días (consultas + reservas por día).
  const semana = useMemo(() => {
    const dias = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return { fecha: d, consultas: 0, reservas: 0 };
    });
    for (const c of consultas) {
      const d = fechaDeConsulta(c);
      const dia = d && dias.find((x) => mismoDia(x.fecha, d));
      if (dia) dia.consultas += 1;
    }
    for (const r of reservas) {
      const d = parseFechaReserva(r.fecha, r.hora);
      const dia = d && dias.find((x) => mismoDia(x.fecha, d));
      if (dia) dia.reservas += 1;
    }
    return dias;
  }, [consultas, reservas]);
  const maxSemana = Math.max(1, ...semana.map((d) => d.consultas + d.reservas));
  const totalSemana = semana.reduce((s, d) => s + d.consultas + d.reservas, 0);

  // Distribución de especies de los pacientes.
  const especies = useMemo(() => {
    const conteo = new Map<string, number>();
    for (const p of pacientes) {
      const clave = especieDelCatalogo(p.especie) ?? (p.especie.trim() ? 'Otras' : 'Sin especie');
      conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
    }
    const lista = Array.from(conteo.entries())
      .map(([nombre, cantidad]) => ({ nombre, cantidad }))
      .sort((a, b) => b.cantidad - a.cantidad);
    // Muestra hasta 4 y agrupa el resto en "Otras".
    if (lista.length <= 4) return lista;
    const resto = lista.slice(3).reduce((s, e) => s + e.cantidad, 0);
    return [...lista.slice(0, 3), { nombre: 'Otras', cantidad: resto }];
  }, [pacientes]);
  const totalEspecies = especies.reduce((s, e) => s + e.cantidad, 0);
  const tiposDeEspecie = new Set(pacientes.map((p) => especieDelCatalogo(p.especie)).filter(Boolean)).size;

  // Pantalla de carga mientras llegan los datos.
  if (cargando) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator size="large" color={C.granate} />
        <Text style={styles.loadingText}>Preparando tu panel…</Text>
      </View>
    );
  }

  const nombresDia = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[anchoContenido, styles.content, {
        paddingTop: insets.top + 70,
        paddingBottom: 90 + insets.bottom,
      }]}
      showsVerticalScrollIndicator={false}
    >
      {/* ===== Cabecera: saludo, agenda de hoy y acciones ===== */}
      <Animated.View entering={FadeInDown.duration(550)} style={styles.hero}>
        {/* Decoración: anillos y brillos. */}
        <View style={styles.heroAnilloGrande} />
        <View style={styles.heroAnilloChico} />
        <View style={styles.heroBrillo} />

        <View style={styles.heroFila}>
          <View style={styles.heroTextos}>
            <View style={styles.heroSaludoFila}>
              <Ionicons name={iconoSaludo} size={14} color="#ffd9a8" />
              <Text style={styles.heroSaludo}>{saludo}{nombreUsuario ? `, ${nombreUsuario}` : ''}</Text>
            </View>
            <Text style={styles.heroTitulo}>Tu clínica, hoy</Text>
            <Text style={styles.heroFecha}>{hoyTexto}</Text>
          </View>
          <View style={styles.heroMarca}>
            <Ionicons name="paw" size={24} color="#fff" />
          </View>
        </View>

        {/* Resumen de hoy en tres cifras. */}
        <View style={styles.heroResumen}>
          <View style={styles.heroDato}>
            <Text style={styles.heroDatoNum}>{citasHoy.length}</Text>
            <Text style={styles.heroDatoTxt}>citas hoy</Text>
          </View>
          <View style={styles.heroSeparador} />
          <View style={styles.heroDato}>
            <Text style={styles.heroDatoNum}>{consultasMes}</Text>
            <Text style={styles.heroDatoTxt}>consultas del mes</Text>
          </View>
          <View style={styles.heroSeparador} />
          <View style={styles.heroDato}>
            <Text style={styles.heroDatoNum}>{proximas.length}</Text>
            <Text style={styles.heroDatoTxt}>reservas próximas</Text>
          </View>
        </View>

        {/* Siguiente cita destacada (efecto vidrio). */}
        {siguiente ? (
          <Toque onPress={() => router.push('/reservas')} style={styles.heroCita}>
            <View style={styles.heroCitaHora}>
              <Text style={styles.heroCitaHoraTxt}>{siguiente.hora || '--:--'}</Text>
              <Text style={styles.heroCitaDia}>{diaRelativo(siguiente.inicio)}</Text>
            </View>
            <View style={styles.heroCitaInfo}>
              <Text style={styles.heroCitaEtiqueta}>SIGUIENTE CITA · {faltaPara(siguiente.inicio).toUpperCase()}</Text>
              <Text style={styles.heroCitaMascota} numberOfLines={1}>{siguiente.mascota}</Text>
              <Text style={styles.heroCitaDetalle} numberOfLines={1}>
                {[siguiente.servicio, siguiente.dueno && `Dueño: ${siguiente.dueno}`].filter(Boolean).join(' · ') || 'Reserva'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.8)" />
          </Toque>
        ) : (
          <View style={styles.heroCita}>
            <Ionicons name="cafe-outline" size={20} color="#ffd9a8" />
            <Text style={styles.heroLibre}>Agenda libre por ahora. ¡Buen momento para ponerte al día!</Text>
          </View>
        )}

        {/* Acciones principales. */}
        <View style={styles.heroAcciones}>
          <Toque onPress={() => router.push('/consulta')} style={styles.botonPrincipal}>
            <Ionicons name="add" size={18} color={C.granate} />
            <Text style={styles.botonPrincipalTxt}>Nueva consulta</Text>
          </Toque>
          <Toque onPress={() => router.push('/reservas')} style={styles.botonSecundario}>
            <Ionicons name="calendar-outline" size={16} color="#fff" />
            <Text style={styles.botonSecundarioTxt}>Agendar</Text>
          </Toque>
        </View>
      </Animated.View>

      {/* ===== Indicadores ===== */}
      <View style={styles.kpiGrid}>
        {[
          { icon: 'paw' as IconName, colores: ['#0dd9ef', '#0891b2'] as [string, string], valor: pacientes.length, etiqueta: 'Pacientes', extra: `${tiposDeEspecie} especie${tiposDeEspecie === 1 ? '' : 's'}`, ruta: '/pacientes' as const },
          { icon: 'medkit' as IconName, colores: ['#f0457a', '#bd1849'] as [string, string], valor: consultas.length, etiqueta: 'Consultas', extra: `+${consultasMes} este mes`, ruta: '/consulta' as const },
          { icon: 'calendar' as IconName, colores: ['#9b2c3a', '#570707'] as [string, string], valor: reservas.length, etiqueta: 'Reservas', extra: `${proximas.length} por venir`, ruta: '/reservas' as const },
          { icon: 'images' as IconName, colores: ['#fbbf24', '#d97706'] as [string, string], valor: fotosCount, etiqueta: 'Archivos', extra: 'Fotos y documentos', ruta: '/multimedia' as const },
        ].map((k, i) => (
          <Animated.View key={k.etiqueta} entering={FadeInUp.delay(120 + i * 70).duration(450)} style={{ width: anchoKpi }}>
            <Indicador
              icon={k.icon}
              colores={k.colores}
              valor={k.valor}
              etiqueta={k.etiqueta}
              extra={k.extra}
              ancho="100%"
              onPress={() => router.push(k.ruta)}
            />
          </Animated.View>
        ))}
      </View>

      {/* ===== Actividad de la semana ===== */}
      <Animated.View entering={FadeInUp.delay(420).duration(450)} style={[styles.panel, SOMBRA]}>
        <View style={styles.panelCabecera}>
          <View style={styles.flex1}>
            <Text style={styles.panelTitulo}>Actividad de la semana</Text>
            <Text style={styles.panelSub}>{totalSemana} movimiento{totalSemana === 1 ? '' : 's'} en los últimos 7 días</Text>
          </View>
          <View style={styles.leyenda}>
            <View style={[styles.leyendaPunto, { backgroundColor: C.rosa }]} />
            <Text style={styles.leyendaTxt}>Consultas</Text>
            <View style={[styles.leyendaPunto, { backgroundColor: C.turquesa, marginLeft: 8 }]} />
            <Text style={styles.leyendaTxt}>Reservas</Text>
          </View>
        </View>
        <View style={styles.grafico}>
          {semana.map((d, i) => {
            const esHoy = i === semana.length - 1;
            const altoC = (d.consultas / maxSemana) * 100;
            const altoR = (d.reservas / maxSemana) * 100;
            return (
              <View key={i} style={styles.barraCol}>
                <Text style={[styles.barraNum, !(d.consultas + d.reservas) && styles.oculto]}>
                  {d.consultas + d.reservas}
                </Text>
                <View style={styles.barraPista}>
                  <View style={[styles.barraSeg, { height: `${altoR}%`, backgroundColor: C.turquesa }]} />
                  <View style={[styles.barraSeg, styles.barraSegArriba, { height: `${altoC}%`, backgroundColor: C.rosa }]} />
                </View>
                <Text style={[styles.barraDia, esHoy && styles.barraDiaHoy]}>{nombresDia[d.fecha.getDay()]}</Text>
              </View>
            );
          })}
        </View>
      </Animated.View>

      {/* ===== Especies atendidas ===== */}
      {totalEspecies > 0 && (
        <Animated.View entering={FadeInUp.delay(480).duration(450)} style={[styles.panel, SOMBRA]}>
          <Text style={styles.panelTitulo}>Especies atendidas</Text>
          <Text style={styles.panelSub}>{totalEspecies} paciente{totalEspecies === 1 ? '' : 's'} registrados</Text>
          <View style={styles.distribucion}>
            {especies.map((e) => (
              <View
                key={e.nombre}
                style={{ flex: e.cantidad, backgroundColor: COLOR_ESPECIE[e.nombre] ?? COLOR_OTRAS }}
              />
            ))}
          </View>
          <View style={styles.especiesLeyenda}>
            {especies.map((e) => (
              <View key={e.nombre} style={styles.especieItem}>
                <View style={[styles.leyendaPunto, { backgroundColor: COLOR_ESPECIE[e.nombre] ?? COLOR_OTRAS }]} />
                <Text style={styles.especieNombre}>{e.nombre}</Text>
                <Text style={styles.especiePct}>{Math.round((e.cantidad / totalEspecies) * 100)}%</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      )}

      {/* ===== Próximas reservas ===== */}
      <Seccion titulo="Próximas reservas" enlace="Ver todas" onEnlace={() => router.push('/reservas')} />
      {proximas.length === 0 ? (
        <View style={[styles.vacio, SOMBRA]}>
          <View style={[styles.vacioIcono, { backgroundColor: '#fdeef2' }]}>
            <Ionicons name="calendar-clear-outline" size={20} color={C.rosa} />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.vacioTitulo}>Sin reservas próximas</Text>
            <Text style={styles.vacioTxt}>Agenda una cita para verla aquí.</Text>
          </View>
        </View>
      ) : (
        proximas.slice(0, 3).map((r, i) => (
          <Animated.View key={r.id} entering={FadeInUp.delay(520 + i * 60).duration(400)}>
            <Toque onPress={() => router.push('/reservas')} style={[styles.fila, SOMBRA]}>
              {/* Calendario en miniatura. */}
              <View style={styles.miniCal}>
                <Text style={styles.miniCalMes}>
                  {r.inicio.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '').toUpperCase()}
                </Text>
                <Text style={styles.miniCalDia}>{r.inicio.getDate()}</Text>
              </View>
              <View style={styles.filaInfo}>
                <Text style={styles.filaTitulo} numberOfLines={1}>{r.mascota}</Text>
                <Text style={styles.filaSub} numberOfLines={1}>
                  {[r.servicio, r.dueno && `Dueño: ${r.dueno}`].filter(Boolean).join(' · ') || 'Reserva'}
                </Text>
              </View>
              <View style={styles.filaDerecha}>
                <View style={[styles.pastilla, mismoDia(r.inicio, ahora) && styles.pastillaHoy]}>
                  <Text style={[styles.pastillaTxt, mismoDia(r.inicio, ahora) && styles.pastillaTxtHoy]}>
                    {diaRelativo(r.inicio)}
                  </Text>
                </View>
                <Text style={styles.filaHora}>{r.hora || '--:--'}</Text>
              </View>
            </Toque>
          </Animated.View>
        ))
      )}

      {/* ===== Últimas consultas ===== */}
      <Seccion titulo="Últimas consultas" enlace="Ver pacientes" onEnlace={() => router.push('/pacientes')} />
      {ultimasConsultas.length === 0 ? (
        <View style={[styles.vacio, SOMBRA]}>
          <View style={[styles.vacioIcono, { backgroundColor: '#e6fbfd' }]}>
            <Ionicons name="medkit-outline" size={20} color="#0891b2" />
          </View>
          <View style={styles.flex1}>
            <Text style={styles.vacioTitulo}>Aún no hay consultas</Text>
            <Text style={styles.vacioTxt}>Registra la primera desde “Nueva consulta”.</Text>
          </View>
        </View>
      ) : (
        ultimasConsultas.map((c, i) => {
          const fecha = fechaDeConsulta(c);
          const color = colorDeNombre(c.nombreMascota);
          return (
            <Animated.View key={c.id} entering={FadeInUp.delay(600 + i * 60).duration(400)}>
              <Toque
                onPress={() => router.push({ pathname: '/historial', params: { nombre: c.nombreMascota } })}
                style={[styles.fila, SOMBRA]}
              >
                <View style={[styles.avatar, { backgroundColor: `${color}1a` }]}>
                  <Text style={[styles.avatarLetra, { color }]}>{c.nombreMascota.charAt(0).toUpperCase()}</Text>
                </View>
                <View style={styles.filaInfo}>
                  <Text style={styles.filaTitulo} numberOfLines={1}>{c.nombreMascota}</Text>
                  <Text style={styles.filaSub} numberOfLines={1}>
                    {c.motivoConsulta || 'Consulta sin motivo registrado'}
                  </Text>
                </View>
                <View style={styles.filaDerecha}>
                  <Text style={styles.filaFecha}>{fecha ? diaRelativo(fecha) : c.fecha || 'Sin fecha'}</Text>
                  <Ionicons name="chevron-forward" size={16} color={C.tenue} />
                </View>
              </Toque>
            </Animated.View>
          );
        })
      )}

      {/* ===== Accesos rápidos ===== */}
      <Seccion titulo="Accesos rápidos" />
      <View style={styles.accesos}>
        {[
          { icon: 'create' as IconName, txt: 'Consulta', color: C.rosa, ruta: '/consulta' as const },
          { icon: 'people' as IconName, txt: 'Pacientes', color: '#0891b2', ruta: '/pacientes' as const },
          { icon: 'calendar' as IconName, txt: 'Reservas', color: C.granate, ruta: '/reservas' as const },
          { icon: 'images' as IconName, txt: 'Multimedia', color: '#d97706', ruta: '/multimedia' as const },
        ].map((a) => (
          <Toque key={a.txt} onPress={() => router.push(a.ruta)} style={[styles.acceso, SOMBRA]}>
            <View style={[styles.accesoIcono, { backgroundColor: `${a.color}14` }]}>
              <Ionicons name={a.icon} size={22} color={a.color} />
            </View>
            <Text style={styles.accesoTxt} numberOfLines={1}>{a.txt}</Text>
          </Toque>
        ))}
      </View>
    </ScrollView>
  );
}

// ---------- Estilos ----------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Transparente: el color de fondo lo pone el layout (botón de paleta).
    backgroundColor: 'transparent',
  },
  centered: { justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: fs(14), color: C.suave, fontWeight: '600' },
  content: { paddingHorizontal: 18 },
  flex1: { flex: 1 },
  oculto: { opacity: 0 },

  // --- Cabecera ---
  hero: {
    borderRadius: 28,
    padding: 22,
    overflow: 'hidden',
    backgroundColor: C.granate,
    backgroundImage: `linear-gradient(145deg, ${C.granateOscuro} 0%, ${C.granate} 45%, ${C.vino} 75%, ${C.rosa} 130%)`,
    boxShadow: '0px 18px 36px rgba(87, 7, 7, 0.35)',
  },
  heroAnilloGrande: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    top: -120,
    right: -90,
  },
  heroAnilloChico: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    top: -60,
    right: -40,
  },
  heroBrillo: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(13, 217, 239, 0.10)',
    bottom: -120,
    left: -70,
  },
  heroFila: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  heroTextos: { flex: 1 },
  heroSaludoFila: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroSaludo: { fontSize: fs(13), color: 'rgba(255,255,255,0.82)', fontWeight: '600', flexShrink: 1 },
  heroTitulo: { fontSize: fs(28), fontWeight: '800', color: '#fff', marginTop: 6, letterSpacing: -0.5 },
  heroFecha: { fontSize: fs(13), color: 'rgba(255,255,255,0.65)', marginTop: 4, textTransform: 'capitalize' },
  heroMarca: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  heroResumen: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  heroDato: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  heroDatoNum: { fontSize: fs(22), fontWeight: '800', color: '#fff' },
  heroDatoTxt: { fontSize: fs(11), color: 'rgba(255,255,255,0.65)', marginTop: 2, textAlign: 'center' },
  heroSeparador: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.14)' },
  heroCita: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 16,
    padding: 12,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  heroCitaHora: {
    minWidth: 62,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: '#fff',
  },
  heroCitaHoraTxt: { fontSize: fs(16), fontWeight: '800', color: C.granate },
  heroCitaDia: { fontSize: fs(10), fontWeight: '700', color: C.rosa, marginTop: 1 },
  heroCitaInfo: { flex: 1, minWidth: 0 },
  heroCitaEtiqueta: { fontSize: fs(10), fontWeight: '800', color: '#ffd9a8', letterSpacing: 0.8 },
  heroCitaMascota: { fontSize: fs(16), fontWeight: '800', color: '#fff', marginTop: 2 },
  heroCitaDetalle: { fontSize: fs(12), color: 'rgba(255,255,255,0.72)', marginTop: 1 },
  heroLibre: { flex: 1, fontSize: fs(13), color: 'rgba(255,255,255,0.85)', lineHeight: fs(18) },
  heroAcciones: { flexDirection: 'row', gap: 10, marginTop: 16 },
  botonPrincipal: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#fff',
    paddingVertical: 13,
    borderRadius: 14,
    boxShadow: '0px 6px 14px rgba(0,0,0,0.18)',
  },
  botonPrincipalTxt: { color: C.granate, fontWeight: '800', fontSize: fs(14) },
  botonSecundario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  botonSecundarioTxt: { color: '#fff', fontWeight: '700', fontSize: fs(14) },

  // --- Indicadores ---
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginTop: 18,
  },
  kpi: {
    backgroundColor: C.tarjeta,
    borderRadius: 20,
    padding: 16,
  },
  kpiTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  kpiIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  kpiValor: { fontSize: fs(28), fontWeight: '800', color: C.tinta, letterSpacing: -0.5 },
  kpiEtiqueta: { fontSize: fs(13), fontWeight: '700', color: C.texto, marginTop: 1 },
  kpiExtra: { fontSize: fs(11), fontWeight: '700', marginTop: 6 },

  // --- Paneles (gráfico y especies) ---
  panel: { backgroundColor: C.tarjeta, borderRadius: 22, padding: 18, marginTop: 14 },
  panelCabecera: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, flexWrap: 'wrap' },
  panelTitulo: { fontSize: fs(16), fontWeight: '800', color: C.tinta },
  panelSub: { fontSize: fs(12), color: C.suave, marginTop: 2 },
  leyenda: { flexDirection: 'row', alignItems: 'center' },
  leyendaPunto: { width: 8, height: 8, borderRadius: 4 },
  leyendaTxt: { fontSize: fs(11), color: C.suave, marginLeft: 4, fontWeight: '600' },
  grafico: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 16, height: 150 },
  barraCol: { flex: 1, alignItems: 'center' },
  barraNum: { fontSize: fs(10), fontWeight: '700', color: C.suave, marginBottom: 4 },
  barraPista: {
    width: '46%',
    maxWidth: 22,
    height: 100,
    borderRadius: 8,
    backgroundColor: '#f3f4f6',
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barraSeg: { width: '100%' },
  barraSegArriba: { borderTopLeftRadius: 8, borderTopRightRadius: 8 },
  barraDia: { fontSize: fs(11), color: C.tenue, fontWeight: '700', marginTop: 8 },
  barraDiaHoy: { color: C.granate },
  distribucion: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    gap: 3,
    marginTop: 14,
  },
  especiesLeyenda: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, rowGap: 8 },
  especieItem: { flexDirection: 'row', alignItems: 'center', width: '50%', gap: 6 },
  especieNombre: { fontSize: fs(12), color: C.texto, fontWeight: '600', flexShrink: 1 },
  especiePct: { fontSize: fs(12), color: C.tenue, fontWeight: '700' },

  // --- Secciones y filas ---
  seccion: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 12 },
  seccionTitulo: { fontSize: fs(18), fontWeight: '800', color: C.tinta, flexShrink: 1, letterSpacing: -0.3 },
  seccionEnlace: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seccionEnlaceTexto: { fontSize: fs(13), fontWeight: '700', color: C.rosa },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.tarjeta,
    borderRadius: 18,
    padding: 12,
    marginBottom: 10,
  },
  filaInfo: { flex: 1, minWidth: 0 },
  filaTitulo: { fontSize: fs(15), fontWeight: '700', color: C.tinta },
  filaSub: { fontSize: fs(12), color: C.suave, marginTop: 2 },
  filaDerecha: { alignItems: 'flex-end', gap: 4, flexShrink: 0 },
  filaHora: { fontSize: fs(14), fontWeight: '800', color: C.tinta },
  filaFecha: { fontSize: fs(12), fontWeight: '600', color: C.tenue },
  miniCal: {
    width: 48,
    borderRadius: 12,
    overflow: 'hidden',
    alignItems: 'center',
    backgroundColor: '#fdf2f4',
    borderWidth: 1,
    borderColor: '#f6dbe1',
  },
  miniCalMes: {
    width: '100%',
    textAlign: 'center',
    fontSize: fs(9),
    fontWeight: '800',
    color: '#fff',
    backgroundColor: C.rosa,
    paddingVertical: 2,
    letterSpacing: 0.6,
  },
  miniCalDia: { fontSize: fs(18), fontWeight: '800', color: C.granate, paddingVertical: 4 },
  pastilla: { backgroundColor: '#f3f4f6', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pastillaHoy: { backgroundColor: '#fde8ee' },
  pastillaTxt: { fontSize: fs(10), fontWeight: '800', color: C.suave },
  pastillaTxtHoy: { color: C.rosa },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  avatarLetra: { fontSize: fs(18), fontWeight: '800' },
  vacio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.tarjeta,
    borderRadius: 18,
    padding: 14,
  },
  vacioIcono: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  vacioTitulo: { fontSize: fs(14), fontWeight: '700', color: C.tinta },
  vacioTxt: { fontSize: fs(12), color: C.suave, marginTop: 2 },

  // --- Accesos rápidos ---
  accesos: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  acceso: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: C.tarjeta,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  accesoIcono: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  accesoTxt: { fontSize: fs(11), fontWeight: '700', color: C.texto },
});
