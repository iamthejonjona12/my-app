// Transiciones de pantalla estilo PowerPoint: cada vez que una pantalla recibe el foco
// se "presenta" con un efecto de diapositiva (desvanecer, empujar, zoom, voltear, cubrir...).

// React y los hooks de efecto.
import React, { useEffect, useState } from 'react';
// Componentes y utilidades de React Native.
import { StyleSheet, useWindowDimensions } from 'react-native';
// Funciones de animación de Reanimated.
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

// Efectos disponibles, inspirados en las transiciones de PowerPoint.
export type EfectoTransicion =
  | 'desvanecer' // Fade: aparece suavemente.
  | 'empujar' // Push: entra desde la derecha empujando.
  | 'barrido' // Wipe: sube desde abajo.
  | 'zoom' // Zoom: crece desde el centro.
  | 'voltear' // Flip: gira en 3D sobre el eje vertical.
  | 'cubo' // Cube: rota en 3D como la cara de un cubo.
  | 'cubrir' // Cover: cae desde arriba con rebote.
  | 'galeria'; // Gallery: entra girando levemente desde un lado.

// Duración base de la animación en milisegundos.
const DURACION = 550;

// Propiedades del componente.
interface Props {
  // Efecto a usar al presentar la pantalla.
  efecto?: EfectoTransicion;
  // Navegación de la pantalla (la entrega screenLayout), para saber cuándo gana el foco.
  navigation: {
    isFocused: () => boolean;
    addListener: (evento: 'focus' | 'blur', cb: () => void) => () => void;
  };
  // Contenido de la pantalla.
  children: React.ReactNode;
}

// Contenedor animado que reproduce la transición cada vez que la pantalla gana el foco.
export function SlideTransition({ efecto = 'desvanecer', navigation, children }: Props) {
  // Indica si la pantalla está visible (enfocada).
  // Empieza en false y se lee el foco real en el efecto (no durante el render).
  const [enfocada, setEnfocada] = useState(false);

  // Escucha cuándo la pantalla gana o pierde el foco.
  useEffect(() => {
    // Estado inicial del foco, leído después del render (en el siguiente cuadro).
    const cuadro = requestAnimationFrame(() => setEnfocada(navigation.isFocused()));
    // Al ganar el foco se marca como enfocada.
    const quitarFocus = navigation.addListener('focus', () => setEnfocada(true));
    // Al perderlo se marca como no enfocada.
    const quitarBlur = navigation.addListener('blur', () => setEnfocada(false));
    // Limpia los listeners al desmontar.
    return () => {
      cancelAnimationFrame(cuadro);
      quitarFocus();
      quitarBlur();
    };
  }, [navigation]);
  // Tamaño de la ventana, para calcular desplazamientos.
  const { width, height } = useWindowDimensions();
  // Progreso de la animación: 0 = inicio del efecto, 1 = pantalla en su sitio.
  const progreso = useSharedValue(0);

  // Cada vez que la pantalla gana el foco se reinicia y reproduce el efecto.
  useEffect(() => {
    // Al perder el foco se deja lista en el inicio del efecto para la próxima vez.
    if (!enfocada) {
      progreso.value = 0;
      return;
    }
    // Animación de entrada: "cubrir" usa un resorte con rebote; el resto, una curva suave.
    const entrada =
      efecto === 'cubrir'
        ? withSpring(1, { damping: 14, stiffness: 120, mass: 0.9 })
        : withTiming(1, { duration: DURACION, easing: Easing.out(Easing.cubic) });
    // Primero vuelve a 0 al instante y luego reproduce la entrada (en el hilo de UI).
    progreso.value = withSequence(withTiming(0, { duration: 0 }), entrada);
  }, [enfocada, efecto, progreso]);

  // Estilo animado que depende del efecto elegido.
  const estiloAnimado = useAnimatedStyle(() => {
    // Valor actual del progreso.
    const p = progreso.value;
    // Opacidad general: casi todos los efectos aparecen desde transparente.
    const opacidad = interpolate(p, [0, 0.6, 1], [0, 1, 1]);

    switch (efecto) {
      case 'empujar':
        return {
          opacity: opacidad,
          transform: [{ translateX: interpolate(p, [0, 1], [width, 0]) }],
        };
      case 'barrido':
        return {
          opacity: opacidad,
          transform: [{ translateY: interpolate(p, [0, 1], [height * 0.35, 0]) }],
        };
      case 'zoom':
        return {
          opacity: interpolate(p, [0, 1], [0, 1]),
          transform: [{ scale: interpolate(p, [0, 1], [0.6, 1]) }],
        };
      case 'voltear':
        return {
          opacity: interpolate(p, [0, 0.5, 1], [0, 1, 1]),
          transform: [
            { perspective: 1000 },
            { rotateY: `${interpolate(p, [0, 1], [90, 0])}deg` },
          ],
        };
      case 'cubo':
        return {
          opacity: opacidad,
          transform: [
            { perspective: 1200 },
            { translateX: interpolate(p, [0, 1], [width / 2, 0]) },
            { rotateY: `${interpolate(p, [0, 1], [-70, 0])}deg` },
            { translateX: interpolate(p, [0, 1], [width / 2, 0]) },
          ],
        };
      case 'cubrir':
        return {
          opacity: interpolate(p, [0, 0.3], [0, 1], 'clamp'),
          transform: [{ translateY: interpolate(p, [0, 1], [-height * 0.5, 0]) }],
        };
      case 'galeria':
        return {
          opacity: opacidad,
          transform: [
            { perspective: 1000 },
            { translateX: interpolate(p, [0, 1], [width * 0.6, 0]) },
            { rotateY: `${interpolate(p, [0, 1], [-35, 0])}deg` },
            { scale: interpolate(p, [0, 1], [0.85, 1]) },
          ],
        };
      case 'desvanecer':
      default:
        return {
          opacity: interpolate(p, [0, 1], [0, 1]),
          transform: [{ scale: interpolate(p, [0, 1], [0.98, 1]) }],
        };
    }
  });

  return (
    // Contenedor animado que ocupa toda la pantalla.
    <Animated.View style={[styles.contenedor, estiloAnimado]}>{children}</Animated.View>
  );
}

// Estilos del contenedor.
const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
  },
});
