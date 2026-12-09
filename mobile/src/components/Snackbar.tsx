import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../theme';

type Props = { message: string; actionLabel?: string; onAction?: () => void; bottom?: number };

export function Snackbar({ message, actionLabel, onAction, bottom = 16 }: Props) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: 24,
        right: 24,
        bottom,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingLeft: 16,
        paddingRight: 8,
        paddingVertical: 8,
        minHeight: 52,
        borderRadius: 12,
        backgroundColor: colors.snack,
        shadowColor: '#2A1630',
        shadowOpacity: 0.25,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
      }}
    >
      <AppText variant="caption" style={{ flex: 1, color: '#FFFFFF' }}>
        {message}
      </AppText>
      {actionLabel && (
        <Pressable accessibilityRole="button" onPress={onAction} style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}>
          <AppText variant="label" style={{ fontSize: 14, color: '#F9B4CC' }}>
            {actionLabel}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
