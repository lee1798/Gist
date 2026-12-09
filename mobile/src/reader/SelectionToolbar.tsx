import React from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { AppText } from '../components/AppText';
import { Icon, IconName } from '../components/Icon';
import { fonts, useTheme } from '../theme';

type Props = {
  x: number;
  y: number;
  onTranslate: () => void;
  onCopy: () => void;
  onShare: () => void;
  onHighlight: () => void;
  onNote: () => void;
};

const WIDTH = 5 * 62 + 12;

/** Small dark bar that appears above a word you press and hold. */
export function SelectionToolbar({ x, y, onTranslate, onCopy, onShare, onHighlight, onNote }: Props) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const left = Math.max(8, Math.min(width - WIDTH - 8, x - WIDTH / 2));
  const top = Math.max(60, y - 84);
  const items: { icon: IconName; label: string; onPress: () => void }[] = [
    { icon: 'translate', label: 'Translate', onPress: onTranslate },
    { icon: 'copy', label: 'Copy', onPress: onCopy },
    { icon: 'share', label: 'Share', onPress: onShare },
    { icon: 'edit', label: 'Highlight', onPress: onHighlight },
    { icon: 'note', label: 'Note', onPress: onNote },
  ];
  return (
    <View
      accessibilityRole="toolbar"
      style={{ position: 'absolute', left, top, flexDirection: 'row', padding: 6, gap: 2, borderRadius: 14, backgroundColor: colors.snack, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 10 }}
    >
      {items.map((it) => (
        <Pressable key={it.label} accessibilityRole="button" accessibilityLabel={it.label} onPress={it.onPress} style={{ width: 62, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
          <Icon name={it.icon} size={20} color="#FFFFFF" />
          <AppText variant="caption" style={{ fontSize: 11, color: '#FFFFFF', fontFamily: fonts.sansMedium }}>
            {it.label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}
