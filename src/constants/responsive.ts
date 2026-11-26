// Escala los tamaños de letra según el ancho de la pantalla.
// Diseño base: teléfono de 375 px de ancho. En pantallas más chicas la letra baja un poco,
// en tablets y web sube con moderación (factor 0.5) para que no quede gigante.
import { Dimensions, PixelRatio } from 'react-native';

const ANCHO_BASE = 375;

// Ancho efectivo: entre 320 (teléfono pequeño) y 600 (tablet/web), para no exagerar.
const anchoPantalla = () => {
  const { width, height } = Dimensions.get('window');
  return Math.min(Math.max(Math.min(width, height), 320), 600);
};

// fs(16) => tamaño de letra adaptado a la pantalla actual.
export function fs(tamano: number, factor = 0.5): number {
  const escala = anchoPantalla() / ANCHO_BASE;
  const resultado = tamano + (tamano * escala - tamano) * factor;
  return Math.round(PixelRatio.roundToNearestPixel(resultado));
}

// Ancho máximo del contenido: en teléfonos ocupa todo, en tablets/web queda centrado y legible.
export const anchoContenido = { width: '100%', maxWidth: 760, alignSelf: 'center' } as const;
