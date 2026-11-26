// HTML con un mapa Leaflet. Se usa dentro de un WebView (Android/iOS) o un iframe (web).
// Al tocar el mapa coloca un marcador y envía { type: 'select', lat, lng } a la app.

// Centro por defecto: La Paz, Bolivia.
export const MAPA_CENTRO_DEFECTO = { lat: -16.5, lng: -68.15, zoom: 13 };

export function crearHtmlLeaflet(centro = MAPA_CENTRO_DEFECTO): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #map { height: 100%; margin: 0; padding: 0; background: #e5e7eb; }
  #aviso { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
           font-family: sans-serif; color: #374151; text-align: center; padding: 12px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
  // Envía un mensaje a React Native (WebView) o a la página padre (iframe en web).
  function enviar(obj) {
    var texto = JSON.stringify(obj);
    if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(texto); }
    else if (window.parent && window.parent !== window) { window.parent.postMessage(texto, '*'); }
  }

  if (!window.L) {
    document.body.innerHTML = '<div id="aviso">No se pudo cargar el mapa. Revisa tu conexión a internet.</div>';
    enviar({ type: 'error' });
  } else {
    var mapa = L.map('map', { zoomControl: true }).setView([${centro.lat}, ${centro.lng}], ${centro.zoom});

    // Teselas de Esri (gratis, sin clave ni cabecera Referer).
    var capa = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 19,
      attribution: 'Tiles &copy; Esri'
    }).addTo(mapa);

    // Si Esri falla varias veces, cambia a OpenStreetMap.
    var fallos = 0, cambiado = false;
    capa.on('tileerror', function () {
      fallos++;
      if (fallos >= 4 && !cambiado) {
        cambiado = true;
        mapa.removeLayer(capa);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, attribution: '&copy; OpenStreetMap'
        }).addTo(mapa);
      }
    });

    var marcador = null;
    function ponerMarcador(lat, lng) {
      if (marcador) { marcador.setLatLng([lat, lng]); }
      else { marcador = L.marker([lat, lng]).addTo(mapa); }
    }

    // Al tocar el mapa: marcador + aviso a la app.
    mapa.on('click', function (e) {
      ponerMarcador(e.latlng.lat, e.latlng.lng);
      enviar({ type: 'select', lat: e.latlng.lat, lng: e.latlng.lng });
    });

    // Mueve el mapa a un punto y pone el marcador (lo usa la búsqueda de direcciones).
    window.irA = function (lat, lng) {
      ponerMarcador(lat, lng);
      mapa.setView([lat, lng], 17);
    };

    // Mensajes desde la app: ir a un punto o limpiar el marcador.
    function recibir(ev) {
      try {
        var data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        if (data && data.type === 'goto') { window.irA(data.lat, data.lng); }
        if (data && data.type === 'clear' && marcador) { mapa.removeLayer(marcador); marcador = null; }
      } catch (err) {}
    }
    window.addEventListener('message', recibir);
    document.addEventListener('message', recibir);

    enviar({ type: 'ready' });
  }
</script>
</body>
</html>`;
}

// Convierte coordenadas en una dirección legible (Nominatim, con Photon como respaldo).
export async function obtenerDireccion(lat: number, lng: number): Promise<string> {
  const coordenadas = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=es&zoom=18&addressdetails=1`,
      { headers: { 'User-Agent': 'FichavetApp/1.0', Accept: 'application/json' } }
    );
    if (r.ok) {
      const d = await r.json();
      const a = d.address || {};
      const calle = [a.road || a.pedestrian || a.footway, a.house_number].filter(Boolean).join(' ');
      const zona = a.neighbourhood || a.suburb || a.quarter;
      const ciudad = a.city || a.town || a.village || a.municipality;
      const partes = [calle, zona, ciudad, a.country].filter(Boolean);
      if (partes.length) return partes.join(', ');
      if (d.display_name) return d.display_name;
    }
  } catch {}
  try {
    const r = await fetch(`https://photon.komoot.io/reverse?lat=${lat}&lon=${lng}&lang=default`);
    if (r.ok) {
      const d = await r.json();
      const p = d.features?.[0]?.properties;
      if (p) {
        const calle = [p.street || p.name, p.housenumber].filter(Boolean).join(' ');
        const partes = [calle, p.district, p.city, p.country].filter(Boolean);
        if (partes.length) return partes.join(', ');
      }
    }
  } catch {}
  return coordenadas;
}

// Sugerencia de dirección para el buscador.
export type SugerenciaDireccion = { id: string; titulo: string; detalle: string; lat: number; lng: number };

// Busca direcciones mientras se escribe (Photon, con Nominatim como respaldo).
// Da prioridad a resultados cercanos al centro del mapa.
export async function buscarDirecciones(texto: string, senal?: AbortSignal): Promise<SugerenciaDireccion[]> {
  const q = texto.trim();
  if (q.length < 3) return [];
  const { lat, lng } = MAPA_CENTRO_DEFECTO;
  try {
    const r = await fetch(
      `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6&lat=${lat}&lon=${lng}&lang=default`,
      { signal: senal }
    );
    if (r.ok) {
      const d = await r.json();
      const lista: SugerenciaDireccion[] = (d.features || []).map((f: any, i: number) => {
        const p = f.properties || {};
        const calle = [p.street, p.housenumber].filter(Boolean).join(' ');
        const titulo = p.name && p.name !== p.street ? p.name : calle || p.name || p.city || q;
        const detalle = [titulo !== calle ? calle : '', p.district || p.locality, p.city, p.state, p.country]
          .filter(Boolean)
          .join(', ');
        const [lon2, lat2] = f.geometry?.coordinates || [0, 0];
        return { id: `${p.osm_type}${p.osm_id}-${i}`, titulo, detalle, lat: lat2, lng: lon2 };
      });
      // Quita resultados repetidos (mismo nombre y misma zona).
      const vistos = new Set<string>();
      const unicos = lista.filter((s) => {
        const clave = `${s.titulo}|${s.detalle}`;
        if (vistos.has(clave)) return false;
        vistos.add(clave);
        return true;
      });
      if (unicos.length) return unicos;
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
  }
  try {
    const r = await fetch(
      `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&limit=6&accept-language=es`,
      { signal: senal, headers: { 'User-Agent': 'FichavetApp/1.0', Accept: 'application/json' } }
    );
    if (r.ok) {
      const d = await r.json();
      return (d as any[]).map((n) => {
        const partes = String(n.display_name || '').split(', ');
        return {
          id: String(n.place_id),
          titulo: partes[0] || q,
          detalle: partes.slice(1).join(', '),
          lat: parseFloat(n.lat),
          lng: parseFloat(n.lon),
        };
      });
    }
  } catch (e) {
    if ((e as Error)?.name === 'AbortError') throw e;
  }
  return [];
}
