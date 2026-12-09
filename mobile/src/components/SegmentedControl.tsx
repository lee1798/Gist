import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../theme';

type Option<T> = { label: string; value: T };
type Props<T> = { options: Option<T>[]; value: T; onChange: (value: T) => void; label: string };

export function SegmentedControl<T extends string>({ options, value, onChange, label }: Props<T>) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 8 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              flex: 1,
              height: 44,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: on ? colors.primary : colors.surface,
              borderWidth: 1,
              borderColor: on ? colors.primary : colors.hair,
            }}
          >
            <AppText variant="caption" color={on ? 'onPrimary' : 'text'} style={{ fontFamily: on ? 'Inter_600SemiBold' : 'Inter_500Medium', fontSize: 14 }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
