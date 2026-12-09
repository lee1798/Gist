import React from 'react';
import { View } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../theme';

/** Warning strip, used for "You're offline". */
export function Banner({ message }: { message: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ paddingHorizontal: 24, paddingVertical: 10, backgroundColor: colors.rating.hard.bg }}>
      <AppText variant="caption" style={{ color: colors.rating.hard.fg }}>
        {message}
      </AppText>
    </View>
  );
}
