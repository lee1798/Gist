import React from 'react';
import { Image, View } from 'react-native';
import { AppText } from './AppText';
import { radius } from '../theme';

type Props = { title: string; color: string; width: number; height: number; showTitle?: boolean; coverUri?: string };

/** Real cover image when the EPUB has one, otherwise a coloured placeholder. */
export function BookCover({ title, color, width, height, showTitle = false, coverUri }: Props) {
  if (coverUri) {
    return (
      <Image
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        source={{ uri: coverUri }}
        resizeMode="cover"
        style={{ width, height, borderRadius: showTitle ? 8 : radius.sm, backgroundColor: color }}
      />
    );
  }
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width,
        height,
        borderRadius: showTitle ? 8 : radius.sm,
        backgroundColor: color,
        padding: showTitle ? 10 : 0,
        justifyContent: 'flex-end',
      }}
    >
      {showTitle && (
        <AppText variant="subtitle" style={{ color: '#FAF5F8', fontSize: 15 }}>
          {title}
        </AppText>
      )}
    </View>
  );
}
