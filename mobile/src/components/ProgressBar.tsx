import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';

type Props = { value: number; height?: number; style?: StyleProp<ViewStyle> };

/** value is 0..1 */
export function ProgressBar({ value, height = 6, style }: Props) {
  const { colors } = useTheme();
  const pct = Math.max(0, Math.min(1, value));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(pct * 100) }}
      style={[{ height, borderRadius: height / 2, backgroundColor: colors.border, overflow: 'hidden' }, style]}
    >
      <View style={{ width: `${pct * 100}%`, height, backgroundColor: colors.primary }} />
    </View>
  );
}
