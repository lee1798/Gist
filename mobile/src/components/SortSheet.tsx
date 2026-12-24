import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { SheetModal } from './SheetModal';
import { SortKey, sortOptions } from '../interactors/library/view';
import { fonts, useTheme } from '../theme';

/** Choose how the library is ordered. */
export function SortSheet({ visible, value, onChange, onClose }: { visible: boolean; value: SortKey; onChange: (key: SortKey) => void; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <AppText variant="heading" style={{ fontSize: 22 }} accessibilityRole="header">
        Sort by
      </AppText>
      <View accessibilityRole="radiogroup" accessibilityLabel="Sort by">
        {sortOptions.map((o) => {
          const on = o.key === value;
          return (
            <Pressable
              key={o.key}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={o.label}
              onPress={() => onChange(o.key)}
              style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
            >
              <AppText style={{ fontFamily: on ? fonts.sansMedium : undefined }}>{o.label}</AppText>
              {on && <Icon name="check" color={colors.primaryText} />}
            </Pressable>
          );
        })}
      </View>
    </SheetModal>
  );
}
