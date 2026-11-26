// Menú en abanico (reemplaza al menú lateral), en la esquina inferior izquierda:
// - El botón de la esquina muestra tu foto de perfil; al tocarlo se abre el abanico.
// - Abanico compacto y transparente de dos capas: disco interior oscuro y banda exterior
//   con íconos blancos en arco (estilo "glass").
// - Los íconos con sub-opciones cambian la banda por sus sub-íconos (+ "Volver").
// - Si no caben todos, la banda se desliza con el dedo (con inercia).
// - Tocar fuera, la foto de la esquina o el botón "atrás" de Android lo cierra.
import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  Extrapolation,
  FadeIn,
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fs } from '@/constants/responsive';
import { useAuth } from '@/context/auth-context';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// Opción del menú: navega a una ruta, ejecuta una acción o abre sub-opciones.
type Opcion = {
  clave: string;
  etiqueta: string;
  icono: IconName;
  ruta?: Href;
  accion?: () => void;
  hijos?: Opcion[];
};

// ---------- Colores (transparentes, estilo vidrio) ----------
const BANDA = 'rgba(87, 7, 7, 0.45)'; // banda exterior granate translúcida
const BANDA_BORDE = 'rgba(255, 255, 255, 0.22)';
const DISCO = 'rgba(28, 18, 22, 0.62)'; // disco interior oscuro translúcido
const ACTIVO = '#0dd9ef';
const ROSA = '#bd1849';
const GRANATE = '#570707';

// ---------- Geometría del arco ----------
// Ángulo 0° = hacia arriba desde la esquina; 90° = hacia la derecha.
const ANG_MIN = 6; // primer ángulo visible
const ANG_MAX = 84; // último ángulo visible
// 'worklet': se usa dentro de las animaciones, que en el teléfono corren en el hilo de UI.
// Sin esta marca, Reanimated no puede llamarla desde ahí y la app se cierra.
const rad = (g: number) => {
  'worklet';
  return (g * Math.PI) / 180;
};

// Estado del deslizamiento de la banda (fuera de React: no provoca renders).
class EstadoDeslizar {
  private anguloAnterior = 0;
  private tiempoAnterior = 0;
  velocidad = 0;

  iniciar(angulo: number, tiempo: number) {
    this.anguloAnterior = angulo;
    this.tiempoAnterior = tiempo;
    this.velocidad = 0;
  }

  // Devuelve cuántos grados se movió el dedo desde el último evento.
  avanzar(angulo: number, tiempo: number) {
    const delta = angulo - this.anguloAnterior;
    const dt = Math.max(tiempo - this.tiempoAnterior, 1);
    this.velocidad = (delta / dt) * 1000;
    this.anguloAnterior = angulo;
    this.tiempoAnterior = tiempo;
    return delta;
  }
}

// Un ícono de la banda: se coloca según su ángulo y se desvanece fuera del abanico.
function IconoArco({
  opcion,
  indice,
  inicio,
  espaciado,
  desplazamiento,
  radio,
  esquinaY,
  activa,
  onPress,
}: {
  opcion: Opcion;
  indice: number;
  inicio: number;
  espaciado: number;
  desplazamiento: SharedValue<number>;
  radio: number;
  esquinaY: number;
  activa: boolean;
  onPress: () => void;
}) {
  const ANCHO = 44;
  const ALTO = 44;
  const estilo = useAnimatedStyle(() => {
    const angulo = inicio + indice * espaciado + desplazamiento.get();
    const x = radio * Math.sin(rad(angulo));
    const y = esquinaY - radio * Math.cos(rad(angulo));
    const opacidad = interpolate(angulo, [ANG_MIN - 8, ANG_MIN, ANG_MAX, ANG_MAX + 8], [0, 1, 1, 0], Extrapolation.CLAMP);
    return {
      opacity: opacidad,
      transform: [{ translateX: x - ANCHO / 2 }, { translateY: y - ALTO / 2 }, { scale: 0.75 + opacidad * 0.25 }],
    };
  });
  const color = activa ? ACTIVO : '#fff';
  return (
    <Animated.View style={[styles.icono, { width: ANCHO, height: ALTO }, estilo]}>
      <Animated.View entering={FadeIn.delay(60 + indice * 25).duration(180)} style={styles.iconoInterior}>
        <Pressable
          onPress={onPress}
          hitSlop={6}
          style={({ pressed }) => [styles.iconoToque, pressed && { transform: [{ scale: 0.85 }], opacity: 0.7 }]}
          accessibilityRole="button"
          accessibilityLabel={opcion.etiqueta}
        >
          <Ionicons name={opcion.icono} size={25} color={color} />
          {opcion.hijos?.length ? <View style={styles.marcaHijos} /> : null}
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

type Props = {
  onAbrirFondo: () => void;
  onCerrarSesion: () => void;
};

export function RadialMenu({ onAbrirFondo, onCerrarSesion }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { user } = useAuth();

  const [abierto, setAbierto] = useState(false);
  // Índice de la opción cuyas sub-opciones se muestran (o null).
  const [padre, setPadre] = useState<number | null>(null);
  // Si la foto de perfil no carga, se muestra la huella.
  const [fotoFallida, setFotoFallida] = useState(false);

  // ---------- Opciones ----------
  const opciones: Opcion[] = useMemo(
    () => [
      { clave: 'inicio', etiqueta: 'Inicio', icono: 'home-outline', ruta: '/' },
      {
        clave: 'consulta',
        etiqueta: 'Consulta',
        icono: 'medkit-outline',
        hijos: [
          { clave: 'nueva', etiqueta: 'Nueva', icono: 'add-circle-outline', ruta: '/consulta' },
          { clave: 'historial', etiqueta: 'Historial', icono: 'time-outline', ruta: '/historial' },
        ],
      },
      {
        clave: 'pacientes',
        etiqueta: 'Pacientes',
        icono: 'paw-outline',
        hijos: [
          { clave: 'lista', etiqueta: 'Lista', icono: 'list-outline', ruta: '/pacientes' },
          { clave: 'fotos', etiqueta: 'Fotos', icono: 'camera-outline', ruta: '/multimedia' },
          { clave: 'hist', etiqueta: 'Historial', icono: 'document-text-outline', ruta: '/historial' },
        ],
      },
      { clave: 'reservas', etiqueta: 'Reservas', icono: 'calendar-outline', ruta: '/reservas' },
      { clave: 'archivos', etiqueta: 'Archivos', icono: 'images-outline', ruta: '/multimedia' },
      { clave: 'ia', etiqueta: 'IA', icono: 'sparkles-outline', ruta: '/ia' },
      {
        clave: 'ajustes',
        etiqueta: 'Ajustes',
        icono: 'settings-outline',
        hijos: [
          { clave: 'perfil', etiqueta: 'Perfil', icono: 'person-circle-outline', ruta: '/perfil' },
          { clave: 'fondo', etiqueta: 'Fondo', icono: 'color-palette-outline', accion: onAbrirFondo },
          { clave: 'salir', etiqueta: 'Salir', icono: 'log-out-outline', accion: onCerrarSesion },
        ],
      },
    ],
    [onAbrirFondo, onCerrarSesion]
  );

  // Íconos que se ven ahora: las opciones principales, o "Volver" + las sub-opciones.
  const visibles: Opcion[] =
    padre === null
      ? opciones
      : [{ clave: 'volver', etiqueta: 'Volver', icono: 'arrow-back' }, ...(opciones[padre].hijos ?? [])];

  // ---------- Tamaños (compactos y adaptados a la pantalla) ----------
  const RQ = Math.min(width * 0.7, height * 0.42, 270); // radio exterior del abanico
  const RI = RQ * 0.5; // radio del disco interior
  const RB = (RI + RQ) / 2; // radio donde van los íconos (centro de la banda)
  const rango = ANG_MAX - ANG_MIN;
  // Espacio entre íconos: repartidos en la banda, pero nunca a menos de ~42 px entre sí.
  const anguloMinimo = (2 * Math.asin(Math.min(1, 21 / RB)) * 180) / Math.PI;
  const espaciado = Math.max(anguloMinimo, Math.min(24, rango / Math.max(visibles.length - 1, 1)));
  const total = (visibles.length - 1) * espaciado;
  // Si caben, se centran; si no, empiezan arriba y se pueden deslizar.
  const inicio = total <= rango ? 45 - total / 2 : ANG_MIN;
  const minDesplazamiento = total <= rango ? 0 : -(total - rango);

  // Esquina inferior izquierda del abanico (coordenadas de la ventana).
  const TAM_BOTON = 58;
  const MARGEN = 16;
  const esquinaX = MARGEN + TAM_BOTON / 2;
  const esquinaY = height - insets.bottom - MARGEN - TAM_BOTON / 2;

  // ---------- Animaciones ----------
  const progreso = useSharedValue(0);
  const desplazamiento = useSharedValue(0);
  const estiloAbanico = useAnimatedStyle(() => ({
    opacity: interpolate(progreso.get(), [0, 0.35, 1], [0, 1, 1]),
    transform: [{ scale: interpolate(progreso.get(), [0, 1], [0.2, 1]) }],
  }));
  const estiloFondo = useAnimatedStyle(() => ({ opacity: progreso.get() }));

  useEffect(() => {
    // Apertura y cierre suaves, sin rebote.
    progreso.set(withTiming(abierto ? 1 : 0, { duration: 220, easing: Easing.out(Easing.cubic) }));
  }, [abierto, progreso]);

  // Al cambiar de grupo, la banda vuelve al principio.
  useEffect(() => {
    cancelAnimation(desplazamiento);
    desplazamiento.set(withTiming(0, { duration: 200 }));
  }, [padre, desplazamiento]);

  const cerrar = () => {
    setAbierto(false);
    setPadre(null);
  };

  const tocar = (o: Opcion, indice: number) => {
    if (o.clave === 'volver') {
      setPadre(null);
      return;
    }
    if (padre === null && o.hijos?.length) {
      setPadre(indice);
      return;
    }
    cerrar();
    if (o.ruta) router.navigate(o.ruta);
    else o.accion?.();
  };

  // ---------- Deslizar la banda con el dedo ----------
  const [deslizar] = useState(() => new EstadoDeslizar());
  const anguloDedo = (x: number, y: number) => (Math.atan2(x - esquinaX, esquinaY - y) * 180) / Math.PI;
  const respuestaArco = useMemo(
    () =>
      PanResponder.create({
        // Los toques simples van a los íconos; solo un arrastre activa el deslizamiento.
        onMoveShouldSetPanResponder: (_e, g) => minDesplazamiento < 0 && Math.hypot(g.dx, g.dy) > 6,
        onPanResponderGrant: (e) => {
          cancelAnimation(desplazamiento);
          deslizar.iniciar(anguloDedo(e.nativeEvent.pageX, e.nativeEvent.pageY), e.nativeEvent.timestamp);
        },
        onPanResponderMove: (e) => {
          const { pageX, pageY, timestamp } = e.nativeEvent;
          const delta = deslizar.avanzar(anguloDedo(pageX, pageY), timestamp);
          const nuevo = Math.min(0, Math.max(minDesplazamiento, desplazamiento.get() - delta));
          desplazamiento.set(nuevo);
        },
        onPanResponderRelease: () => {
          if (Math.abs(deslizar.velocidad) > 40) {
            desplazamiento.set(
              withDecay({ velocity: -deslizar.velocidad, deceleration: 0.993, clamp: [minDesplazamiento, 0] })
            );
          }
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [minDesplazamiento, esquinaX, esquinaY, desplazamiento, deslizar]
  );

  // Botón "atrás" de Android: primero vuelve del submenú, luego cierra.
  useEffect(() => {
    if (!abierto) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (padre !== null) setPadre(null);
      else cerrar();
      return true;
    });
    return () => sub.remove();
  }, [abierto, padre]);

  const rutaDe = (o: Opcion) => (typeof o.ruta === 'string' ? o.ruta : '');
  const activa = (o: Opcion) => rutaDe(o) === pathname || (o.hijos ?? []).some((h) => rutaDe(h) === pathname);

  const foto = user?.fotoUrl && !fotoFallida ? user.fotoUrl : null;
  // Caja del abanico: un círculo centrado en la esquina (solo se ve el cuarto superior derecho).
  const caja = RQ + 2;

  return (
    <View style={styles.capa} pointerEvents="box-none">
      {/* Velo muy suave detrás: tocarlo cierra el menú. */}
      {abierto && (
        <Animated.View style={[StyleSheet.absoluteFill, styles.velo, estiloFondo]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={cerrar} accessibilityLabel="Cerrar menú" />
        </Animated.View>
      )}

      {abierto && (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.abanicoCaja,
            { left: esquinaX - caja, top: esquinaY - caja, width: caja * 2, height: caja * 2 },
            estiloAbanico,
          ]}
        >
          {/* Banda exterior translúcida (recibe el deslizamiento). */}
          <View
            {...respuestaArco.panHandlers}
            style={[styles.banda, { left: 2, top: 2, width: RQ * 2, height: RQ * 2, borderRadius: RQ }]}
          />
          {/* Disco interior oscuro translúcido. */}
          <View
            pointerEvents="none"
            style={[
              styles.disco,
              { left: caja - RI, top: caja - RI, width: RI * 2, height: RI * 2, borderRadius: RI },
            ]}
          />
          {/* Nombre del grupo abierto, dentro del disco. */}
          {padre !== null && (
            <Animated.Text
              entering={FadeIn}
              pointerEvents="none"
              style={[styles.tituloGrupo, { left: caja + 8, top: caja - RI * 0.62 }]}
              numberOfLines={1}
            >
              {opciones[padre].etiqueta}
            </Animated.Text>
          )}
          {/* Íconos de la banda (posición relativa a la esquina = centro de la caja). */}
          <View pointerEvents="box-none" style={{ position: 'absolute', left: caja, top: 0, width: 0, height: 0 }}>
            {visibles.map((o, i) => (
              <IconoArco
                key={`${padre ?? 'raiz'}-${o.clave}`}
                opcion={o}
                indice={i}
                inicio={inicio}
                espaciado={espaciado}
                desplazamiento={desplazamiento}
                radio={RB}
                esquinaY={caja}
                activa={activa(o)}
                onPress={() => tocar(o, i)}
              />
            ))}
          </View>
        </Animated.View>
      )}

      {/* Botón de la esquina: tu foto de perfil. Abre el menú; abierto, lo cierra. */}
      <Pressable
        onPress={() => (abierto ? cerrar() : setAbierto(true))}
        style={({ pressed }) => [
          styles.botonEsquina,
          {
            left: esquinaX - TAM_BOTON / 2,
            top: esquinaY - TAM_BOTON / 2,
            width: TAM_BOTON,
            height: TAM_BOTON,
            borderRadius: TAM_BOTON / 2,
          },
          pressed && { transform: [{ scale: 0.92 }] },
        ]}
        accessibilityRole="button"
        accessibilityLabel={abierto ? 'Cerrar menú' : 'Abrir menú'}
      >
        {foto ? (
          <Image
            source={{ uri: foto }}
            style={{ width: TAM_BOTON - 6, height: TAM_BOTON - 6, borderRadius: (TAM_BOTON - 6) / 2 }}
            contentFit="cover"
            onError={() => setFotoFallida(true)}
          />
        ) : (
          <View style={[styles.sinFoto, { width: TAM_BOTON - 6, height: TAM_BOTON - 6, borderRadius: (TAM_BOTON - 6) / 2 }]}>
            <Ionicons name="paw" size={24} color="#fff" />
          </View>
        )}
        {/* Indicador: punto verde (cerrado) o X (abierto). */}
        <View style={[styles.indicador, abierto && styles.indicadorCerrar]}>
          {abierto ? <Ionicons name="close" size={11} color="#fff" /> : null}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  capa: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 60,
  },
  velo: { backgroundColor: 'rgba(15, 10, 12, 0.18)' },
  abanicoCaja: { position: 'absolute' },
  banda: {
    position: 'absolute',
    backgroundColor: BANDA,
    borderWidth: 1,
    borderColor: BANDA_BORDE,
    boxShadow: '0px 0px 24px rgba(87, 7, 7, 0.25)',
  },
  disco: {
    position: 'absolute',
    backgroundColor: DISCO,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  tituloGrupo: {
    position: 'absolute',
    color: '#fff',
    fontSize: fs(13),
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  icono: { position: 'absolute', left: 0, top: 0 },
  iconoInterior: { flex: 1 },
  iconoToque: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  marcaHijos: {
    position: 'absolute',
    right: 4,
    top: 4,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#fbbf24',
  },
  botonEsquina: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    boxShadow: '0px 8px 18px rgba(0, 0, 0, 0.3)',
  },
  sinFoto: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ROSA,
    backgroundImage: `linear-gradient(135deg, ${GRANATE} 0%, ${ROSA} 100%)`,
  },
  indicador: {
    position: 'absolute',
    right: 1,
    bottom: 1,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  indicadorCerrar: { backgroundColor: ROSA, width: 18, height: 18, borderRadius: 9 },
});
