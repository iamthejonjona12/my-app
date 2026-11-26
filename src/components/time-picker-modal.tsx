// Ventana para elegir la hora de una reserva tocando, sin escribir.
// - Horarios cada 30 min agrupados en Mañana, Tarde y Noche.
// - Marca como "Ocupado" las horas ya reservadas ese día.
// - Si la fecha es hoy, desactiva las horas que ya pasaron.
// - "Hora exacta": ajusta hora y minutos con + y −.
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { fs } from '../constants/responsive';

const GRANATE = '#570707';
const ROSA = '#bd1849';

type Props = {
  visible: boolean;
  // Hora elegida ("hh:mm") o vacía.
  valor: string;
  // Fecha de la reserva ("dd/mm/aaaa"), para saber si es hoy.
  fecha: string;
  // Horas ya reservadas ese día ("hh:mm").
  ocupadas: string[];
  onSelect: (hora: string) => void;
  onClose: () => void;
};

const dosDigitos = (n: number) => String(n).padStart(2, '0');

// Lista de horarios entre dos horas (cada 30 min).
const horarios = (desde: number, hasta: number) => {
  const lista: string[] = [];
  for (let h = desde; h < hasta; h++) {
    lista.push(`${dosDigitos(h)}:00`, `${dosDigitos(h)}:30`);
  }
  return lista;
};

const GRUPOS: { titulo: string; icono: React.ComponentProps<typeof Ionicons>['name']; horas: string[] }[] = [
  { titulo: 'Mañana', icono: 'sunny-outline', horas: horarios(7, 12) },
  { titulo: 'Tarde', icono: 'partly-sunny-outline', horas: horarios(12, 18) },
  { titulo: 'Noche', icono: 'moon-outline', horas: horarios(18, 22) },
];

// Convierte "hh:mm" en minutos desde medianoche.
const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

// Formato 12 h para mostrar debajo ("2:30 p. m.").
const formato12 = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  const sufijo = h < 12 ? 'a. m.' : 'p. m.';
  return `${h % 12 === 0 ? 12 : h % 12}:${dosDigitos(m)} ${sufijo}`;
};

// true si "dd/mm/aaaa" es la fecha de hoy.
const esHoy = (fecha: string) => {
  const [d, m, a] = fecha.split('/').map(Number);
  const hoy = new Date();
  return d === hoy.getDate() && m === hoy.getMonth() + 1 && a === hoy.getFullYear();
};

export default function TimePickerModal({ visible, valor, fecha, ocupadas, onSelect, onClose }: Props) {
  const insets = useSafeAreaInsets();
  // Hora y minutos del ajuste fino (empieza en la hora elegida o 09:00).
  const [hExacta, setHExacta] = useState(() => (valor ? Number(valor.split(':')[0]) : 9));
  const [mExacta, setMExacta] = useState(() => (valor ? Number(valor.split(':')[1]) : 0));

  // Minutos actuales si la reserva es hoy (para bloquear horas pasadas).
  const ahora = new Date();
  const limite = fecha && esHoy(fecha) ? ahora.getHours() * 60 + ahora.getMinutes() : -1;
  const ocupadasSet = new Set(ocupadas);

  const elegir = (hora: string) => {
    onSelect(hora);
    onClose();
  };

  const horaExacta = `${dosDigitos(hExacta)}:${dosDigitos(mExacta)}`;
  const exactaPasada = limite >= 0 && aMinutos(horaExacta) <= limite;
  const exactaOcupada = ocupadasSet.has(horaExacta);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.fondo} onPress={onClose}>
        <Pressable style={[styles.hoja, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
          <View style={styles.asa} />
          <View style={styles.cabecera}>
            <View style={styles.cabeceraIcono}>
              <Ionicons name="time" size={20} color="#fff" />
            </View>
            <View style={styles.flex1}>
              <Text style={styles.titulo}>Seleccionar hora</Text>
              <Text style={styles.subtitulo}>{fecha ? `Reserva del ${fecha}` : 'Elige primero la fecha para ver horas ocupadas'}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={24} color="#6b7280" />
            </Pressable>
          </View>

          {/* Leyenda. */}
          <View style={styles.leyenda}>
            <View style={[styles.punto, { backgroundColor: GRANATE }]} />
            <Text style={styles.leyendaTxt}>Elegida</Text>
            <View style={[styles.punto, { backgroundColor: '#e5e7eb', marginLeft: 12 }]} />
            <Text style={styles.leyendaTxt}>Ocupada / pasada</Text>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={styles.lista}>
            {GRUPOS.map((g) => (
              <View key={g.titulo} style={styles.grupo}>
                <View style={styles.grupoCabecera}>
                  <Ionicons name={g.icono} size={15} color={ROSA} />
                  <Text style={styles.grupoTitulo}>{g.titulo}</Text>
                </View>
                <View style={styles.rejilla}>
                  {g.horas.map((h) => {
                    const ocupada = ocupadasSet.has(h);
                    const pasada = limite >= 0 && aMinutos(h) <= limite;
                    const desactivada = ocupada || pasada;
                    const elegida = valor === h;
                    return (
                      <Pressable
                        key={h}
                        disabled={desactivada}
                        onPress={() => elegir(h)}
                        style={({ pressed }) => [
                          styles.hora,
                          elegida && styles.horaElegida,
                          desactivada && styles.horaDesactivada,
                          pressed && !desactivada && { transform: [{ scale: 0.95 }] },
                        ]}
                      >
                        <Text
                          style={[
                            styles.horaTxt,
                            elegida && styles.horaTxtElegida,
                            desactivada && styles.horaTxtDesactivada,
                          ]}
                        >
                          {h}
                        </Text>
                        <Text style={[styles.horaSub, elegida && styles.horaSubElegida]}>
                          {ocupada ? 'Ocupado' : formato12(h)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}

            {/* Hora exacta con + y −. */}
            <View style={styles.exacta}>
              <Text style={styles.grupoTitulo}>Hora exacta</Text>
              <View style={styles.exactaFila}>
                <Ajustador
                  valor={dosDigitos(hExacta)}
                  etiqueta="Hora"
                  onMenos={() => setHExacta((h) => (h + 23) % 24)}
                  onMas={() => setHExacta((h) => (h + 1) % 24)}
                />
                <Text style={styles.dosPuntos}>:</Text>
                <Ajustador
                  valor={dosDigitos(mExacta)}
                  etiqueta="Min"
                  onMenos={() => setMExacta((m) => (m + 55) % 60)}
                  onMas={() => setMExacta((m) => (m + 5) % 60)}
                />
              </View>
              <Pressable
                disabled={exactaPasada || exactaOcupada}
                onPress={() => elegir(horaExacta)}
                style={[styles.usar, (exactaPasada || exactaOcupada) && styles.usarDesactivado]}
              >
                <Ionicons name="checkmark-circle" size={18} color="#fff" />
                <Text style={styles.usarTxt}>
                  {exactaOcupada ? 'Hora ocupada' : exactaPasada ? 'Esa hora ya pasó' : `Usar ${horaExacta} · ${formato12(horaExacta)}`}
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Control con − valor + para la hora exacta.
function Ajustador({ valor, etiqueta, onMenos, onMas }: { valor: string; etiqueta: string; onMenos: () => void; onMas: () => void }) {
  return (
    <View style={styles.ajustador}>
      <Pressable onPress={onMas} hitSlop={6} style={styles.ajusteBtn}>
        <Ionicons name="chevron-up" size={20} color={GRANATE} />
      </Pressable>
      <Text style={styles.ajusteValor}>{valor}</Text>
      <Text style={styles.ajusteEtiqueta}>{etiqueta}</Text>
      <Pressable onPress={onMenos} hitSlop={6} style={styles.ajusteBtn}>
        <Ionicons name="chevron-down" size={20} color={GRANATE} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  fondo: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  hoja: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '88%',
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  asa: { alignSelf: 'center', width: 42, height: 5, borderRadius: 3, backgroundColor: '#e5e7eb', marginBottom: 12 },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cabeceraIcono: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GRANATE,
    backgroundImage: `linear-gradient(135deg, ${GRANATE}, ${ROSA})`,
  },
  titulo: { fontSize: fs(18), fontWeight: '800', color: '#111827' },
  subtitulo: { fontSize: fs(12), color: '#6b7280', marginTop: 1 },
  leyenda: { flexDirection: 'row', alignItems: 'center', marginTop: 14, marginBottom: 4 },
  punto: { width: 10, height: 10, borderRadius: 3 },
  leyendaTxt: { fontSize: fs(11), color: '#6b7280', marginLeft: 5, fontWeight: '600' },
  lista: { marginTop: 6 },
  grupo: { marginTop: 12 },
  grupoCabecera: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  grupoTitulo: { fontSize: fs(13), fontWeight: '800', color: '#374151', letterSpacing: 0.3 },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  hora: {
    width: '23.5%',
    alignItems: 'center',
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#fdf6f7',
    borderWidth: 1,
    borderColor: '#f3dde2',
  },
  horaElegida: { backgroundColor: GRANATE, borderColor: GRANATE, boxShadow: '0px 6px 14px rgba(87,7,7,0.3)' },
  horaDesactivada: { backgroundColor: '#f3f4f6', borderColor: '#f3f4f6' },
  horaTxt: { fontSize: fs(15), fontWeight: '800', color: GRANATE },
  horaTxtElegida: { color: '#fff' },
  horaTxtDesactivada: { color: '#b6bac2', textDecorationLine: 'line-through' },
  horaSub: { fontSize: fs(9), color: '#9ca3af', marginTop: 1, fontWeight: '600' },
  horaSubElegida: { color: 'rgba(255,255,255,0.8)' },
  exacta: { marginTop: 18, padding: 14, borderRadius: 18, backgroundColor: '#f9fafb', borderWidth: 1, borderColor: '#eef0f3' },
  exactaFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 8 },
  dosPuntos: { fontSize: fs(28), fontWeight: '800', color: '#111827', marginTop: -14 },
  ajustador: { alignItems: 'center', minWidth: 70 },
  ajusteBtn: { padding: 4, borderRadius: 10, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e5e7eb' },
  ajusteValor: { fontSize: fs(30), fontWeight: '800', color: '#111827', marginTop: 4 },
  ajusteEtiqueta: { fontSize: fs(10), color: '#9ca3af', fontWeight: '700', marginBottom: 4 },
  usar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: GRANATE,
  },
  usarDesactivado: { backgroundColor: '#c7cbd3' },
  usarTxt: { color: '#fff', fontWeight: '800', fontSize: fs(14) },
});
