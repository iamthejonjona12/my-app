// Texto que usa los colores del tema y estilos predefinidos (título, subtítulo, enlace, código...).

// Tamaño de letra adaptado al ancho de la pantalla.
import { fs } from '@/constants/responsive';
import { Platform, StyleSheet, Text, type TextProps } from 'react-native';

import { Fonts, ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Propiedades: las de Text más el tipo de estilo y el color del tema.
export type ThemedTextProps = TextProps & {
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'linkPrimary' | 'code';
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'default', themeColor, ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return (
    <Text
      // Se aplica el color del tema y el estilo correspondiente al tipo.
      style={[
        { color: theme[themeColor ?? 'text'] },
        type === 'default' && styles.default,
        type === 'title' && styles.title,
        type === 'small' && styles.small,
        type === 'smallBold' && styles.smallBold,
        type === 'subtitle' && styles.subtitle,
        type === 'link' && styles.link,
        type === 'linkPrimary' && styles.linkPrimary,
        type === 'code' && styles.code,
        style,
      ]}
      {...rest}
    />
  );
}

// Estilos para cada tipo de texto.
const styles = StyleSheet.create({
  small: {
    fontSize: fs(14),
    lineHeight: fs(20),
    fontWeight: 500,
  },
  smallBold: {
    fontSize: fs(14),
    lineHeight: fs(20),
    fontWeight: 700,
  },
  default: {
    fontSize: fs(16),
    lineHeight: fs(24),
    fontWeight: 500,
  },
  title: {
    fontSize: fs(48),
    fontWeight: 600,
    lineHeight: fs(52),
  },
  subtitle: {
    fontSize: fs(32),
    lineHeight: fs(44),
    fontWeight: 600,
  },
  link: {
    lineHeight: fs(30),
    fontSize: fs(14),
  },
  linkPrimary: {
    lineHeight: fs(30),
    fontSize: fs(14),
    color: '#3c87f7',
  },
  code: {
    fontFamily: Fonts.mono,
    fontWeight: Platform.select({ android: 700 }) ?? 500,
    fontSize: fs(12),
  },
});
