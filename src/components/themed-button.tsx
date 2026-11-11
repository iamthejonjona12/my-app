import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, type TextProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export type ThemedButtonProps = {
  title?: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextProps['style'];
};

export function ThemedButton({
  title = 'Botón',
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  style,
  textStyle,
}: ThemedButtonProps) {
  const theme = useTheme();

  const backgroundColor =
    variant === 'primary' ? theme.text : variant === 'secondary' ? theme.backgroundElement : 'transparent';
  const textColor =
    variant === 'primary' ? theme.background : variant === 'secondary' ? theme.text : theme.text;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        { backgroundColor },
        variant === 'outline' && { borderWidth: 1.5, borderColor: theme.text },
        (disabled || loading) && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text style={[styles.text, { color: textColor }, textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
  },
  text: {
    fontSize: 16,
    fontWeight: 600,
  },
  disabled: {
    opacity: 0.5,
  },
});
