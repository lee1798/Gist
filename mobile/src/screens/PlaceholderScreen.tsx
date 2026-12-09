import React from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { useTheme } from '../theme';

export function PlaceholderScreen({ title }: { title: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg, gap: 8 }}>
      <AppText variant="title">{title}</AppText>
      <AppText color="muted">Coming next</AppText>
    </View>
  );
}
