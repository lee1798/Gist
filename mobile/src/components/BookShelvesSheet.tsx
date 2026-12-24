import React, { useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { Book } from '../data/sampleBooks';
import { AppText } from './AppText';
import { Button } from './Button';
import { Icon } from './Icon';
import { SheetModal } from './SheetModal';
import { MAX_SHELF_NAME } from '../interactors/shelves/shelves';
import { radius, useTheme } from '../theme';

export type ShelfChoice = { id: string; name: string; checked: boolean };

/** Put one book on or off shelves, or start a new shelf for it. */
export function BookShelvesSheet({ book, choices, onToggle, onCreate, onClose }: { book: Book | null; choices: ShelfChoice[]; onToggle: (shelfId: string) => void; onCreate: (name: string) => string | null; onClose: () => void }) {
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setName('');
    setError(null);
    onClose();
  };
  const create = () => {
    const message = onCreate(name);
    setError(message);
    if (!message) setName('');
  };
  if (!book) return <SheetModal visible={false} onClose={close}>{null}</SheetModal>;

  return (
    <SheetModal visible onClose={close}>
      <AppText variant="heading" style={{ fontSize: 22 }} accessibilityRole="header">
        Shelves
      </AppText>
      <AppText variant="caption" color="muted" numberOfLines={1}>
        {book.title}
      </AppText>
      <ScrollView style={{ maxHeight: 240 }}>
        {choices.length === 0 && <AppText color="muted">You have no shelves yet. Make one below.</AppText>}
        {choices.map((c) => (
          <Pressable
            key={c.id}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: c.checked }}
            accessibilityLabel={c.name}
            onPress={() => onToggle(c.id)}
            style={{ minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
          >
            <AppText numberOfLines={1} style={{ flex: 1 }}>
              {c.name}
            </AppText>
            {c.checked && <Icon name="check" color={colors.primaryText} />}
          </Pressable>
        ))}
      </ScrollView>
      <View style={{ gap: 8 }}>
        <TextInput
          accessibilityLabel="New shelf name"
          placeholder="New shelf"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setError(null);
          }}
          maxLength={MAX_SHELF_NAME + 10}
          onSubmitEditing={create}
          style={{ minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, color: colors.text }}
        />
        {error ? (
          <AppText accessibilityRole="alert" variant="caption" style={{ color: colors.danger }}>
            {error}
          </AppText>
        ) : null}
        <Button label="Make shelf and add book" variant="secondary" onPress={create} />
        <Button label="Done" onPress={close} />
      </View>
    </SheetModal>
  );
}
