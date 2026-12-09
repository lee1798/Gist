import React from 'react';
import { GestureResponderEvent, Text, View } from 'react-native';

type Props = {
  paragraphs: string[];
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  color: string;
  align: 'left' | 'justify';
  selectedKey: string | null;
  highlightBg: string;
  highlightColor: string;
  highlights?: Record<string, string>; // saved highlights: word key -> colour
  onWordPress: (word: string, key: string) => void;
  onWordLongPress?: (word: string, key: string, pageX: number, pageY: number) => void;
  onParagraphLayout?: (index: number, y: number) => void;
};

/** Renders paragraphs with every word tappable. Press and hold selects a word. */
export function ReaderText({
  paragraphs,
  fontFamily,
  fontSize,
  lineHeight,
  color,
  align,
  selectedKey,
  highlightBg,
  highlightColor,
  highlights = {},
  onWordPress,
  onWordLongPress,
  onParagraphLayout,
}: Props) {
  return (
    <View>
      {paragraphs.map((p, pi) => (
        <Text
          key={pi}
          onLayout={(e) => onParagraphLayout?.(pi, e.nativeEvent.layout.y)}
          android_hyphenationFrequency={align === 'justify' ? 'full' : 'none'}
          style={{ fontFamily, fontSize, lineHeight, color, textAlign: align, marginBottom: Math.round(fontSize * 0.8) }}
        >
          {p.split(/(\s+)/).map((tok, ti) => {
            if (tok === '' || /^\s+$/.test(tok)) return tok;
            const key = `${pi}-${ti}`;
            const clean = tok.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
            const saved = highlights[key];
            const bg = key === selectedKey ? highlightBg : saved;
            return (
              <Text
                key={key}
                onPress={() => onWordPress(clean, key)}
                onLongPress={(e: GestureResponderEvent) => onWordLongPress?.(clean, key, e.nativeEvent.pageX, e.nativeEvent.pageY)}
                style={bg ? { backgroundColor: bg, color: highlightColor } : undefined}
              >
                {tok}
              </Text>
            );
          })}
        </Text>
      ))}
    </View>
  );
}
