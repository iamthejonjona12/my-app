// Versión web del mapa Leaflet: usa un iframe (react-native-webview no funciona en web).
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { crearHtmlLeaflet, obtenerDireccion } from '../lib/leaflet-map-html';
import type { LeafletMapPickerProps } from './leaflet-map-picker';

export default function LeafletMapPicker({ onSelect, height = 260, ubicacion }: LeafletMapPickerProps) {
  const html = useMemo(() => crearHtmlLeaflet(), []);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const onSelectRef = useRef(onSelect);
  const [buscando, setBuscando] = useState(false);
  const [listo, setListo] = useState(false);

  // Mueve el mapa cuando llega una ubicación nueva (y el mapa ya cargó).
  useEffect(() => {
    if (!listo || !ubicacion) return;
    iframeRef.current?.contentWindow?.postMessage(JSON.stringify({ type: 'goto', lat: ubicacion.lat, lng: ubicacion.lng }), '*');
  }, [listo, ubicacion]);

  // Mantiene el callback actualizado sin volver a registrar el listener.
  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const alMensaje = async (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      let data: any;
      try { data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data; } catch { return; }
      if (data?.type === 'ready') { setListo(true); return; }
      if (data?.type !== 'select') return;
      setBuscando(true);
      try {
        const direccion = await obtenerDireccion(data.lat, data.lng);
        onSelectRef.current(direccion, data.lat, data.lng);
      } finally {
        setBuscando(false);
      }
    };
    window.addEventListener('message', alMensaje);
    return () => window.removeEventListener('message', alMensaje);
  }, []);

  return (
    <View style={[styles.contenedor, { height }]}>
      <iframe
        ref={iframeRef}
        srcDoc={html}
        title="Mapa"
        style={{ border: 0, width: '100%', height: '100%' }}
      />
      {buscando && (
        <View style={styles.cargando} pointerEvents="none">
          <Text style={styles.cargandoTexto}>Buscando dirección…</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
    marginTop: 8,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#030303',
    backgroundColor: '#e5e7eb',
  },
  cargando: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(17,24,39,0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  cargandoTexto: { color: '#fff', fontSize: fs(13) },
});
