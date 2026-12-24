import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { SheetModal } from './SheetModal';
import { shelfCountLabel } from '../interactors/shelves/shelves';
import { fonts, useTheme } from '../theme';

export type ShelfOption = { id: string; name: string; count: number };

/** Choose which shelf the library shows. */
export function ShelfSheet({ visible, shelves, total, activeId, onChoose, onManage, onClose }: { visible: boolean; shelves: ShelfOption[]; total: number; activeId: string | null; onChoose: (id: string | null) => void; onManage: () => void; onClose: () => void }) {
  const { colors } = useTheme();
  const row = (id: string | null, name: string, count: number) => {
    const on = id === activeId;
    return (
      <Pressable
        key={id ?? 'all'}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${name}, ${shelfCountLabel(count)}`}
        onPress={() => onChoose(id)}
        style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
      >
        <View style={{ flex: 1 }}>
          <AppText numberOfLines={1} style={{ fontFamily: on ? fonts.sansMedium : undefined }}>
            {name}
          </AppText>
          <AppText variant="caption" color="muted">
            {shelfCountLabel(count)}
          </AppText>
        </View>
        {on && <Icon name="check" color={colors.primaryText} />}
      </Pressable>
    );
  };
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <AppText variant="heading" style={{ fontSize: 22 }} accessibilityRole="header">
        Shelves
      </AppText>
      <ScrollView style={{ maxHeight: 360 }} accessibilityRole="radiogroup">
        {row(null, 'All books', total)}
        {shelves.map((s) => row(s.id, s.name, s.count))}
      </ScrollView>
      <Pressable accessibilityRole="button" accessibilityLabel="Manage shelves" onPress={onManage} style={{ minHeight: 48, justifyContent: 'center' }}>
        <AppText variant="label">Manage shelves</AppText>
      </Pressable>
    </SheetModal>
  );
}
