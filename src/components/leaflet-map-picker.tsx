// Mapa Leaflet (Android/iOS) dentro de un WebView. Al tocar un punto devuelve la dirección.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { crearHtmlLeaflet, obtenerDireccion } from '../lib/leaflet-map-html';

export type LeafletMapPickerProps = {
  // Se llama con la dirección del punto tocado.
  onSelect: (direccion: string, lat: number, lng: number) => void;
  // Avisan cuando el dedo entra/sale del mapa (para pausar el scroll del padre).
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  height?: number;
  // Si cambia, el mapa se mueve a ese punto y pone el marcador.
  ubicacion?: { lat: number; lng: number } | null;
};

export default function LeafletMapPicker({ onSelect, onInteractionStart, onInteractionEnd, height = 260, ubicacion }: LeafletMapPickerProps) {
  const html = useMemo(() => crearHtmlLeaflet(), []);
  const [buscando, setBuscando] = useState(false);
  const [listo, setListo] = useState(false);
  const webviewRef = useRef<WebView>(null);

  // Mueve el mapa cuando llega una ubicación nueva (y el mapa ya cargó).
  useEffect(() => {
    if (!listo || !ubicacion) return;
    webviewRef.current?.injectJavaScript(`window.irA && window.irA(${ubicacion.lat}, ${ubicacion.lng}); true;`);
  }, [listo, ubicacion]);

  const alMensaje = async (e: WebViewMessageEvent) => {
    let data: any;
    try { data = JSON.parse(e.nativeEvent.data); } catch { return; }
    if (data?.type === 'ready') { setListo(true); return; }
    if (data?.type !== 'select') return;
    setBuscando(true);
    try {
      const direccion = await obtenerDireccion(data.lat, data.lng);
      onSelect(direccion, data.lat, data.lng);
    } finally {
      setBuscando(false);
    }
  };

  return (
    <View
      style={[styles.contenedor, { height }]}
      onTouchStart={onInteractionStart}
      onTouchEnd={onInteractionEnd}
      onTouchCancel={onInteractionEnd}
    >
      <WebView
        ref={webviewRef}
        originWhitelist={['*']}
        source={{ html, baseUrl: 'https://localhost/' }}
        onMessage={alMensaje}
        javaScriptEnabled
        domStorageEnabled
        nestedScrollEnabled
        mixedContentMode="always"
        setSupportMultipleWindows={false}
        style={styles.webview}
      />
      {buscando && (
        <View style={styles.cargando} pointerEvents="none">
          <ActivityIndicator size="small" color="#fff" />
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
  webview: { flex: 1, backgroundColor: 'transparent' },
  cargando: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(17,24,39,0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  cargandoTexto: { color: '#fff', fontSize: fs(13) },
});
