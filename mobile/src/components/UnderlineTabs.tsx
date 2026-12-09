import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { fonts, useTheme } from '../theme';

type Props<T extends string> = { tabs: { key: T; label: string }[]; value: T; onChange: (k: T) => void };

export function UnderlineTabs<T extends string>({ tabs, value, onChange }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row' }}>
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <Pressable
            key={t.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(t.key)}
            style={{ flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: on ? 3 : 1, borderBottomColor: on ? colors.primary : colors.border }}
          >
            <AppText variant="caption" style={{ fontFamily: on ? fonts.sansBold : fonts.sansMedium, fontSize: 14, color: on ? colors.primaryText : colors.muted }}>
              {t.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
