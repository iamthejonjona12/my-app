// Pantalla de perfil — estilo SynthWave '84.
// Muestra los datos de la cuenta y permite cerrar sesión.
// Sol retro con franjas, cuadrícula de neón en perspectiva, textos que brillan
// y un anillo de luz que pulsa alrededor del avatar. Sin dependencias nuevas.

// Tamaño de letra y ancho máximo adaptados a la pantalla.
import { fs, anchoContenido } from '@/constants/responsive';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { AntDesign, Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/auth-context';
import type { UsuarioApp } from '../../context/auth-context';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

// ---------- Paleta SynthWave '84 ----------
const N = {
  fondo: '#1A1325',         // noche morada
  fondoTarjeta: '#241B2F',
  borde: 'rgba(255, 126, 219, 0.35)',
  rosa: '#FF7EDB',
  cian: '#36F9F6',
  amarillo: '#FEDE5D',
  naranja: '#F97E72',
  morado: '#B893CE',
  verde: '#72F1B8',
  texto: '#F5F3FF',
  textoTenue: '#9D8FB8',
};

// Letra monoespaciada para los títulos (look retro de terminal).
const MONO = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' });

// Brillo de neón para textos (funciona en iOS y Android).
const neon = (color: string, radio = 12) => ({
  textShadowColor: color,
  textShadowOffset: { width: 0, height: 0 },
  textShadowRadius: radio,
});

// Brillo de neón para cajas (sombra de color).
const brilloCaja = (color: string, radio = 14, opacidad = 0.8) => ({
  shadowColor: color,
  shadowOffset: { width: 0, height: 0 },
  shadowOpacity: opacidad,
  shadowRadius: radio,
  elevation: 10,
});

// ---------- Datos del proveedor ----------
interface ProveedorInfo {
  etiqueta: string;
  detalle: string;
  color: string; // color de neón asociado
  icono: React.ReactNode;
}

function obtenerProveedor(usuario: UsuarioApp): ProveedorInfo {
  if (usuario.proveedor === 'google') {
    return {
      etiqueta: 'Cuenta de Google',
      detalle: 'Iniciaste sesión con Google',
      color: N.rosa,
      icono: <AntDesign name="google" size={15} color={N.rosa} />,
    };
  }
  if (usuario.proveedor === 'apple') {
    return {
      etiqueta: 'Cuenta de Apple',
      detalle: 'Iniciaste sesión con Apple',
      color: N.texto,
      icono: <Ionicons name="logo-apple" size={16} color={N.texto} />,
    };
  }
  return {
    etiqueta: 'Correo electrónico',
    detalle: 'Iniciaste sesión con tu correo',
    color: N.amarillo,
    icono: <Ionicons name="mail" size={15} color={N.amarillo} />,
  };
}

// Iniciales del nombre (máximo 2) para el avatar.
function obtenerIniciales(nombre: string | null) {
  const limpio = (nombre || '').trim();
  if (!limpio) return '?';
  return limpio
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
}

// ---------- Sol retro con franjas ----------
// Franjas de arriba hacia abajo: color y espacio vacío debajo (crece hacia abajo).
const FRANJAS = [
  { color: N.amarillo, alto: 34, hueco: 0 },
  { color: '#FDC35F', alto: 22, hueco: 3 },
  { color: '#FCA764', alto: 18, hueco: 4 },
  { color: N.naranja, alto: 15, hueco: 5 },
  { color: '#FB7A9E', alto: 12, hueco: 6 },
  { color: N.rosa, alto: 10, hueco: 7 },
  { color: '#E26BD0', alto: 8, hueco: 8 },
];

function SolRetro({ pulso }: { pulso: Animated.Value }) {
  return (
    <View style={styles.solZona} pointerEvents="none">
      {/* Halo exterior que respira */}
      <Animated.View
        style={[
          styles.solHalo,
          {
            opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.7] }),
            transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }],
          },
        ]}
      />
      <View style={styles.sol}>
        {FRANJAS.map((f, i) => (
          <View key={i}>
            {f.hueco > 0 && <View style={{ height: f.hueco }} />}
            <View style={{ height: f.alto, backgroundColor: f.color }} />
          </View>
        ))}
      </View>
    </View>
  );
}

// ---------- Cuadrícula de neón en perspectiva ----------
function CuadriculaNeon() {
  const horizontales = Array.from({ length: 12 });
  const verticales = Array.from({ length: 17 });
  return (
    <View style={styles.cuadriculaZona} pointerEvents="none">
      <View style={styles.cuadriculaPlano}>
        {horizontales.map((_, i) => (
          <View key={`h${i}`} style={[styles.lineaH, { top: i * 28 }]} />
        ))}
        {verticales.map((_, i) => (
          <View key={`v${i}`} style={[styles.lineaV, { left: i * 40 }]} />
        ))}
      </View>
      {/* Línea del horizonte brillante */}
      <View style={styles.horizonte} />
    </View>
  );
}

// ---------- Fila de dato ----------
function FilaDato({
  icono,
  etiqueta,
  valor,
  color,
}: {
  icono: IconName;
  etiqueta: string;
  valor: string;
  color: string;
}) {
  return (
    <View style={styles.filaDato}>
      <View style={[styles.filaIcono, { borderColor: color }, brilloCaja(color, 8, 0.6)]}>
        <Ionicons name={icono} size={17} color={color} style={neon(color, 6)} />
      </View>
      <View style={styles.filaTexto}>
        <Text style={styles.filaEtiqueta}>{etiqueta}</Text>
        <Text style={styles.filaValor} numberOfLines={1}>
          {valor}
        </Text>
      </View>
    </View>
  );
}

// ---------- Pantalla ----------
export default function Perfil() {
  const insets = useSafeAreaInsets();
  const { user, cerrarSesion } = useAuth();
  const [fotoFallida, setFotoFallida] = useState(false);
  const [saliendo, setSaliendo] = useState(false);

  // Pulso de neón (0 ↔ 1 en bucle).
  const pulso = useRef(new Animated.Value(0)).current;
  // Entrada de la pantalla.
  const entrada = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrada, {
      toValue: 1,
      duration: 700,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const bucle = Animated.loop(
      Animated.sequence([
        Animated.timing(pulso, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(pulso, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    bucle.start();
    return () => bucle.stop();
  }, []);

  const proveedor = useMemo<ProveedorInfo>(
    () =>
      user
        ? obtenerProveedor(user)
        : {
            etiqueta: 'Sin sesión',
            detalle: 'No hay una cuenta activa',
            color: N.textoTenue,
            icono: <Ionicons name="person-outline" size={16} color={N.textoTenue} />,
          },
    [user],
  );

  // Sin sesión.
  if (!user) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Ionicons name="planet-outline" size={56} color={N.rosa} style={neon(N.rosa, 16)} />
        <Text style={[styles.vacioTitulo, neon(N.cian, 10)]}>SIN SEÑAL</Text>
        <Text style={styles.vacioTexto}>No hay una sesión activa.</Text>
      </View>
    );
  }

  const mostrarFoto = !!user.fotoUrl && !fotoFallida;

  const salir = async () => {
    setSaliendo(true);
    try {
      await cerrarSesion();
    } finally {
      setSaliendo(false);
    }
  };

  // Animación de aparición (sube y se ilumina).
  const aparecer = (retraso: number) => ({
    opacity: entrada.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }),
    transform: [
      {
        translateY: entrada.interpolate({
          inputRange: [0, 1],
          outputRange: [20 + retraso, 0],
        }),
      },
    ],
  });

  return (
    <View style={styles.container}>
      {/* Brillos de fondo de toda la pantalla */}
      <View style={[styles.glowFondo, styles.glowRosa]} pointerEvents="none" />
      <View style={[styles.glowFondo, styles.glowCian]} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[
          anchoContenido,
          styles.content,
          { paddingTop: insets.top + 70, paddingBottom: 60 + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ===== Cabecera: sol, cuadrícula, avatar ===== */}
        <Animated.View style={[styles.hero, aparecer(0)]}>
          <SolRetro pulso={pulso} />
          <CuadriculaNeon />

          {/* Avatar con anillo de neón que pulsa */}
          <View style={styles.avatarZona}>
            <Animated.View
              style={[
                styles.avatarAnillo,
                brilloCaja(N.cian, 18, 1),
                { opacity: pulso.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) },
              ]}
            />
            <View style={styles.avatarMarco}>
              {mostrarFoto ? (
                <Image
                  source={{ uri: user.fotoUrl as string }}
                  style={styles.avatar}
                  onError={() => setFotoFallida(true)}
                />
              ) : (
                <View style={[styles.avatar, styles.avatarPlaceholder]}>
                  <Text style={[styles.avatarIniciales, neon(N.rosa, 14)]}>
                    {obtenerIniciales(user.displayName)}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Nombre y correo */}
          <Text style={[styles.heroNombre, neon(N.rosa, 16)]} numberOfLines={1}>
            {user.displayName || 'Usuario sin nombre'}
          </Text>
          <Text style={[styles.heroCorreo, neon(N.cian, 8)]} numberOfLines={1}>
            {user.email || 'Correo no disponible'}
          </Text>

          {/* Etiqueta del proveedor */}
          <View style={[styles.proveedorPill, { borderColor: proveedor.color }, brilloCaja(proveedor.color, 10, 0.7)]}>
            {proveedor.icono}
            <Text style={[styles.proveedorPillTexto, { color: proveedor.color }, neon(proveedor.color, 6)]}>
              {proveedor.etiqueta}
            </Text>
          </View>
        </Animated.View>

        {/* ===== Datos de la cuenta ===== */}
        <Animated.View style={aparecer(20)}>
          <View style={styles.seccionFila}>
            <View style={[styles.seccionLinea, { backgroundColor: N.rosa }, brilloCaja(N.rosa, 6)]} />
            <Text style={[styles.seccionTitulo, neon(N.cian, 10)]}>DATOS DE LA CUENTA</Text>
            <View style={[styles.seccionLinea, { backgroundColor: N.rosa }, brilloCaja(N.rosa, 6)]} />
          </View>

          <View style={[styles.tarjeta, brilloCaja(N.rosa, 20, 0.35)]}>
            <FilaDato
              icono="person-outline"
              etiqueta="NOMBRE"
              valor={user.displayName || 'No compartido por el proveedor'}
              color={N.rosa}
            />
            <View style={styles.separador} />
            <FilaDato
              icono="mail-outline"
              etiqueta="CORREO ELECTRÓNICO"
              valor={user.email || 'No compartido por el proveedor'}
              color={N.cian}
            />
            <View style={styles.separador} />
            <FilaDato
              icono="log-in-outline"
              etiqueta="MÉTODO DE ACCESO"
              valor={proveedor.detalle}
              color={N.amarillo}
            />

            {user.proveedor === 'apple' ? (
              <>
                <View style={styles.separador} />
                <View style={styles.notaFila}>
                  <Ionicons name="information-circle-outline" size={16} color={N.morado} />
                  <Text style={styles.nota}>
                    Apple solo comparte tu nombre y correo la primera vez que inicias sesión.
                    Guardamos esos datos en este dispositivo para mostrarlos aquí.
                  </Text>
                </View>
              </>
            ) : null}
          </View>
        </Animated.View>

        {/* ===== Cerrar sesión ===== */}
        <Animated.View style={aparecer(40)}>
          <Pressable
            onPress={salir}
            disabled={saliendo}
            accessibilityRole="button"
            accessibilityLabel="Cerrar sesión"
            style={({ pressed }) => [
              styles.botonSalir,
              brilloCaja(N.rosa, pressed ? 26 : 16, 0.9),
              pressed && styles.botonSalirPresionado,
              saliendo && { opacity: 0.7 },
            ]}
          >
            {({ pressed }) =>
              saliendo ? (
                <ActivityIndicator color={N.rosa} size="small" />
              ) : (
                <>
                  <Ionicons
                    name="power"
                    size={18}
                    color={pressed ? N.fondo : N.rosa}
                    style={pressed ? undefined : neon(N.rosa, 8)}
                  />
                  <Text
                    style={[
                      styles.botonSalirTexto,
                      pressed ? { color: N.fondo } : neon(N.rosa, 10),
                    ]}
                  >
                    CERRAR SESIÓN
                  </Text>
                </>
              )
            }
          </Pressable>
        </Animated.View>
      </ScrollView>
    </View>
  );
}

// ---------- Estilos ----------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    // Transparente: el color de fondo lo pone el layout (botón de paleta).
    backgroundColor: 'transparent',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  vacioTitulo: {
    fontFamily: MONO,
    fontSize: fs(18),
    fontWeight: '700',
    letterSpacing: 4,
    color: N.cian,
    marginTop: 8,
  },
  vacioTexto: {
    fontSize: fs(14),
    color: N.textoTenue,
  },
  content: {
    paddingHorizontal: 20,
  },

  // Brillos de fondo
  glowFondo: {
    position: 'absolute',
    borderRadius: 999,
  },
  glowRosa: {
    width: 320,
    height: 320,
    backgroundColor: 'rgba(255, 126, 219, 0.10)',
    top: -80,
    right: -120,
  },
  glowCian: {
    width: 280,
    height: 280,
    backgroundColor: 'rgba(54, 249, 246, 0.07)',
    bottom: 40,
    left: -140,
  },

  // Cabecera
  hero: {
    backgroundColor: '#140E22',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: N.borde,
    paddingTop: 30,
    paddingBottom: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    overflow: 'hidden',
  },

  // Sol
  solZona: {
    position: 'absolute',
    top: 18,
    alignSelf: 'center',
    width: 210,
    height: 210,
    alignItems: 'center',
    justifyContent: 'center',
  },
  solHalo: {
    position: 'absolute',
    width: 210,
    height: 210,
    borderRadius: 105,
    backgroundColor: 'rgba(249, 126, 114, 0.25)',
  },
  sol: {
    width: 170,
    height: 170,
    borderRadius: 85,
    overflow: 'hidden',
    ...brilloCaja(N.naranja, 30, 0.9),
  },

  // Cuadrícula
  cuadriculaZona: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 170,
    overflow: 'hidden',
    alignItems: 'center',
  },
  cuadriculaPlano: {
    width: 640,
    height: 340,
    marginTop: -40,
    transform: [{ perspective: 300 }, { rotateX: '62deg' }],
  },
  lineaH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: 'rgba(255, 126, 219, 0.55)',
  },
  lineaV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 1.5,
    backgroundColor: 'rgba(255, 126, 219, 0.45)',
  },
  horizonte: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: N.rosa,
    ...brilloCaja(N.rosa, 10, 1),
  },

  // Avatar
  avatarZona: {
    width: 116,
    height: 116,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 46,
    marginBottom: 18,
  },
  avatarAnillo: {
    position: 'absolute',
    width: 116,
    height: 116,
    borderRadius: 58,
    borderWidth: 2.5,
    borderColor: N.cian,
  },
  avatarMarco: {
    width: 100,
    height: 100,
    borderRadius: 50,
    padding: 3,
    backgroundColor: N.fondo,
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 47,
  },
  avatarPlaceholder: {
    backgroundColor: '#2D1F45',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarIniciales: {
    fontFamily: MONO,
    fontSize: fs(34),
    fontWeight: '800',
    color: N.rosa,
  },

  // Nombre y correo
  heroNombre: {
    fontSize: fs(26),
    fontWeight: '900',
    fontStyle: 'italic',
    color: '#FFF0FA',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  heroCorreo: {
    fontFamily: MONO,
    fontSize: fs(13),
    color: N.cian,
    marginTop: 6,
    textAlign: 'center',
  },

  // Etiqueta del proveedor
  proveedorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(26, 19, 37, 0.85)',
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 18,
  },
  proveedorPillTexto: {
    fontSize: fs(13),
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // Sección
  seccionFila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 30,
    marginBottom: 14,
  },
  seccionLinea: {
    flex: 1,
    height: 1.5,
    borderRadius: 1,
  },
  seccionTitulo: {
    fontFamily: MONO,
    fontSize: fs(13),
    fontWeight: '700',
    letterSpacing: 3,
    color: N.cian,
  },

  // Tarjeta
  tarjeta: {
    backgroundColor: N.fondoTarjeta,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: N.borde,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  filaDato: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
  },
  filaIcono: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: 'rgba(26, 19, 37, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filaTexto: {
    flex: 1,
  },
  filaEtiqueta: {
    fontFamily: MONO,
    fontSize: fs(10.5),
    fontWeight: '700',
    color: N.textoTenue,
    letterSpacing: 1.5,
  },
  filaValor: {
    fontSize: fs(15),
    fontWeight: '600',
    color: N.texto,
    marginTop: 4,
  },
  separador: {
    height: 1,
    backgroundColor: 'rgba(184, 147, 206, 0.15)',
    marginLeft: 56,
  },
  notaFila: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
  },
  nota: {
    flex: 1,
    fontSize: fs(12),
    lineHeight: fs(18),
    color: N.textoTenue,
  },

  // Botón cerrar sesión
  botonSalir: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 56,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: N.rosa,
    backgroundColor: 'rgba(255, 126, 219, 0.08)',
    marginTop: 30,
  },
  botonSalirPresionado: {
    backgroundColor: N.rosa,
    transform: [{ scale: 0.985 }],
  },
  botonSalirTexto: {
    fontFamily: MONO,
    fontSize: fs(15),
    fontWeight: '800',
    letterSpacing: 3,
    color: N.rosa,
  },
});
