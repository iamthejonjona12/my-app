/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Devuelve los colores del tema actual (claro u oscuro).
export function useTheme() {
  const scheme = useColorScheme();
  const theme = !scheme ? 'light' : scheme;

  return Colors[theme];
}
