import React from 'react';
import { Pressable, StyleProp, ViewStyle } from 'react-native';
import { AppText } from './AppText';
import { radius, useTheme } from '../theme';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', style }: Props) {
  const { colors } = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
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
          opacity: pressed ? 0.85 : 1,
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
