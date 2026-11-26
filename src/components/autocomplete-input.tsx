// Campo de texto con sugerencias mientras se escribe (estilo IntelliSense de VS Code).
// - Filtra sin importar mayúsculas ni tildes; primero lo que empieza igual, luego lo que contiene.
// - Resalta en la sugerencia la parte que coincide con lo escrito.
// - Tocar una sugerencia la acepta. En teclado físico/web: ↑ ↓ para moverse, Enter o Tab para aceptar, Esc para cerrar.
import React, { useMemo, useRef, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  type StyleProp, type TextStyle, type TextInputProps, type TextInputKeyPressEvent,
} from 'react-native';
import { normalizarTexto } from '../constants/razas';
import { fs } from '../constants/responsive';

export type Sugerencia<T = unknown> = {
  clave: string;
  etiqueta: string;
  detalle?: string;
  icono?: string;
  dato?: T;
};

type Props<T> = Omit<TextInputProps, 'value' | 'onChangeText' | 'style'> & {
  value: string;
  onChangeText: (texto: string) => void;
  sugerencias: Sugerencia<T>[];
  onAceptar: (sugerencia: Sugerencia<T>) => void;
  style?: StyleProp<TextStyle>;
  // Muestra la lista completa al enfocar aunque el campo esté vacío (como Ctrl+Espacio).
  mostrarAlEnfocar?: boolean;
  maxSugerencias?: number;
};

// Parte el texto en [antes, coincidencia, después] para resaltar lo escrito.
function partirCoincidencia(texto: string, consulta: string): [string, string, string] {
  const q = normalizarTexto(consulta);
  if (!q) return [texto, '', ''];
  const i = normalizarTexto(texto).indexOf(q);
  if (i < 0) return [texto, '', ''];
  return [texto.slice(0, i), texto.slice(i, i + q.length), texto.slice(i + q.length)];
}

export default function AutocompleteInput<T>({
  value, onChangeText, sugerencias, onAceptar, style, mostrarAlEnfocar = false, maxSugerencias = 6, ...resto
}: Props<T>) {
  const [enfocado, setEnfocado] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [activa, setActiva] = useState(0);
  const temporizadorBlur = useRef<ReturnType<typeof setTimeout> | null>(null);

  const filtradas = useMemo(() => {
    const q = normalizarTexto(value);
    if (!q) return mostrarAlEnfocar ? sugerencias.slice(0, maxSugerencias) : [];
    const empiezan: Sugerencia<T>[] = [];
    const contienen: Sugerencia<T>[] = [];
    for (const s of sugerencias) {
      const e = normalizarTexto(s.etiqueta);
      if (e === q) continue; // ya está escrito completo: no hace falta sugerirlo
      if (e.startsWith(q)) empiezan.push(s);
      else if (e.includes(q)) contienen.push(s);
    }
    return [...empiezan, ...contienen].slice(0, maxSugerencias);
  }, [value, sugerencias, mostrarAlEnfocar, maxSugerencias]);

  const visible = enfocado && abierto && filtradas.length > 0;
  const indice = Math.min(activa, Math.max(filtradas.length - 1, 0));

  const aceptar = (s: Sugerencia<T>) => {
    onAceptar(s);
    setAbierto(false);
    setActiva(0);
  };

  const alEscribir = (texto: string) => {
    onChangeText(texto);
    setAbierto(true);
    setActiva(0);
  };

  const alTecla = (e: TextInputKeyPressEvent) => {
    if (!visible) return;
    const tecla = e.nativeEvent.key;
    if (tecla === 'ArrowDown') {
      setActiva((i) => (i + 1) % filtradas.length);
      (e as any).preventDefault?.();
    } else if (tecla === 'ArrowUp') {
      setActiva((i) => (i - 1 + filtradas.length) % filtradas.length);
      (e as any).preventDefault?.();
    } else if (tecla === 'Tab' || tecla === 'Enter') {
      aceptar(filtradas[indice]);
      (e as any).preventDefault?.();
    } else if (tecla === 'Escape') {
      setAbierto(false);
    }
  };

  return (
    <View style={styles.envoltura}>
      <TextInput
        {...resto}
        style={style}
        value={value}
        onChangeText={alEscribir}
        onKeyPress={alTecla}
        autoCorrect={false}
        onSubmitEditing={(e) => {
          if (visible) aceptar(filtradas[indice]);
          resto.onSubmitEditing?.(e);
        }}
        onFocus={(e) => {
          if (temporizadorBlur.current) clearTimeout(temporizadorBlur.current);
          setEnfocado(true);
          setAbierto(true);
          resto.onFocus?.(e);
        }}
        onBlur={(e) => {
          // Pequeña espera para que el toque en una sugerencia alcance a registrarse.
          temporizadorBlur.current = setTimeout(() => setEnfocado(false), 180);
          resto.onBlur?.(e);
        }}
      />
      {visible && (
        <View style={styles.lista}>
          {filtradas.map((s, i) => {
            const [antes, igual, despues] = partirCoincidencia(s.etiqueta, value);
            const seleccionada = i === indice;
            return (
              <TouchableOpacity
                key={s.clave}
                style={[styles.item, seleccionada && styles.itemActivo]}
                onPress={() => aceptar(s)}
                onPressIn={() => setActiva(i)}
              >
                <Text style={styles.icono}>{s.icono ?? '◆'}</Text>
                <View style={styles.textos}>
                  <Text style={styles.etiqueta} numberOfLines={1}>
                    {antes}
                    <Text style={styles.coincidencia}>{igual}</Text>
                    {despues}
                  </Text>
                  {s.detalle ? <Text style={styles.detalle} numberOfLines={1}>{s.detalle}</Text> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  envoltura: { width: '100%' },
  lista: {
    width: '100%',
    marginTop: 2,
    backgroundColor: '#1F2430',
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#3B4252',
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingHorizontal: 10, gap: 8 },
  itemActivo: { backgroundColor: '#04395E' },
  icono: { color: '#C586C0', fontSize: fs(13), width: 18, textAlign: 'center' },
  textos: { flex: 1 },
  etiqueta: { color: '#D4D4D4', fontSize: fs(15) },
  coincidencia: { color: '#4FC1FF', fontWeight: 'bold' },
  detalle: { color: '#9DA5B4', fontSize: fs(12), marginTop: 1 },
});
