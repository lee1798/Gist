import React from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { radius, useTheme } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
  /** Greyed out and ignores taps. */
  disabled?: boolean;
};

export function Button({ label, onPress, variant = 'primary', style, disabled = false }: Props) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        {
          height: 48,
          borderRadius: radius.md,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 20,
          backgroundColor: primary ? colors.primary : colors.surface,
          borderWidth: primary ? 0 : 1,
          borderColor: colors.hair,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      <AppText variant="label" color={primary ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}
