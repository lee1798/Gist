import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme';

export function BottomSheet({ children, inline }: { children: React.ReactNode; inline?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        ...(inline ? {} : { position: 'absolute' as const, left: 0, right: 0, bottom: 0 }),
        backgroundColor: colors.surface,
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        paddingTop: 12,
        paddingHorizontal: 24,
        paddingBottom: Math.max(insets.bottom, 12) + 16,
        gap: 8,
        shadowColor: '#2A1630',
        shadowOpacity: 0.15,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: -8 },
        elevation: 16,
      }}
    >
      <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.hair, marginBottom: 8 }} />
      {children}
    </View>
  );
}
