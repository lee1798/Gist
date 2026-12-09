import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { highlightColors } from '../annotations/reducer';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { SheetModal } from '../components/SheetModal';
import { TextField } from '../components/TextField';
import { fonts, useTheme } from '../theme';

type Props = {
  visible: boolean;
  text: string;
  context: string;
  initialColor?: string;
  initialNote?: string;
  existing: boolean;
  onSave: (color: string, note: string) => void;
  onDelete: () => void;
  onClose: () => void;
};

export function HighlightSheet({ visible, text, context, initialColor, initialNote, existing, onSave, onDelete, onClose }: Props) {
  const { colors } = useTheme();
  const [color, setColor] = useState(initialColor ?? highlightColors[0]);
  const [note, setNote] = useState(initialNote ?? '');

  useEffect(() => {
    if (visible) {
      setColor(initialColor ?? highlightColors[0]);
      setNote(initialNote ?? '');
    }
  }, [visible, initialColor, initialNote]);

  return (
    <SheetModal visible={visible} onClose={onClose}>
      <AppText variant="heading" style={{ fontSize: 22 }} accessibilityRole="header">
        {existing ? 'Edit highlight' : 'Highlight'}
      </AppText>
      <AppText color="muted" numberOfLines={3} style={{ fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 }}>
        “{context}”
      </AppText>
      <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
        Colour
      </AppText>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 14, paddingBottom: 4 }}>
        {highlightColors.map((c) => {
          const on = c === color;
          return (
            <Pressable
              key={c}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`Colour ${highlightColors.indexOf(c) + 1}`}
              onPress={() => setColor(c)}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c, borderWidth: on ? 3 : 1, borderColor: on ? colors.primary : colors.hair }}
            />
          );
        })}
      </View>
      <TextField label="Note" value={note} onChangeText={setNote} placeholder="Write a note…" multiline />
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8 }}>
        <Button label="Save" onPress={() => onSave(color, note.trim())} style={{ flex: 2 }} />
        <Button label="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
      </View>
      {existing && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Remove highlight on ${text}`} onPress={onDelete} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <AppText variant="label" style={{ color: colors.danger, fontSize: 14 }}>
            Remove highlight
          </AppText>
        </Pressable>
      )}
    </SheetModal>
  );
}
