// Vista (View) con color de fondo tomado del tema actual.

import { View, type ViewProps } from 'react-native';

import { ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedViewProps = ViewProps & {
  lightColor?: ThemeColor;
  darkColor?: ThemeColor;
  type?: keyof ReturnType<typeof useTheme>;
};

// Usa el color "background" por defecto o el indicado en "type".
export function ThemedView({ style, lightColor, darkColor, type, ...otherProps }: ThemedViewProps) {
  const theme = useTheme();

  return <View style={[{ backgroundColor: theme[type ?? 'background'] }, style]} {...otherProps} />;
}
