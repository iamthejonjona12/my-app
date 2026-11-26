// Botón reutilizable que adapta sus colores al tema (claro/oscuro).

// Componentes de React Native y tipos para estilos.
// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, type TextProps, type ViewStyle } from 'react-native';

// Hook que devuelve los colores del tema actual.
import { useTheme } from '@/hooks/use-theme';

// Propiedades del botón: texto, acción, variante y estados de carga/deshabilitado.
export type ThemedButtonProps = {
  title?: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextProps['style'];
};

// Componente botón; recibe sus propiedades con valores por defecto.
export function ThemedButton({
  title = 'Botón',
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
}: ThemedButtonProps) {
  // Colores del tema actual.
  const theme = useTheme();

  // Colores de fondo y de texto según la variante elegida.
  const backgroundColor =
    variant === 'primary' ? theme.text : variant === 'secondary' ? theme.backgroundElement : 'transparent';
  const textColor =
    variant === 'primary' ? theme.background : variant === 'secondary' ? theme.text : theme.text;

  return (
    // Botón que se puede tocar.
    <TouchableOpacity
      // Opacidad al presionarlo.
      activeOpacity={0.7}
      // Se desactiva si está deshabilitado o cargando.
      disabled={disabled || loading}
      // Función que se ejecuta al tocarlo.
      onPress={onPress}
      // Combina los estilos según la variante y el estado.
      style={[
        styles.button,
        { backgroundColor },
        variant === 'outline' && { borderWidth: 1.5, borderColor: theme.text },
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {/* Mientras carga muestra un indicador en lugar del texto */}
      {loading ? (
        // Indicador de carga.
        <ActivityIndicator color={textColor} />
      ) : (
        // Texto del botón.
        <Text style={[styles.text, { color: textColor }, textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

// Estilos base del botón.
const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  text: {
    fontSize: fs(16),
    fontWeight: 600,
  },
  disabled: {
    opacity: 0.5,
  },
});
