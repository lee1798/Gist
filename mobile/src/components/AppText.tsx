import React from 'react';
import { Text, TextProps } from 'react-native';
import { textStyles, TextVariant, useTheme } from '../theme';

type Props = TextProps & {
  variant?: TextVariant;
  color?: 'text' | 'muted' | 'primaryText' | 'onPrimary';
};

/** Text grows with the phone's font-size setting, up to 1.6x by default so fixed-size layouts keep working. */
export function AppText({ variant = 'body', color = 'text', style, maxFontSizeMultiplier = 1.6, ...rest }: Props) {
  const { colors } = useTheme();
  return <Text {...rest} maxFontSizeMultiplier={maxFontSizeMultiplier} style={[textStyles[variant], { color: colors[color] }, style]} />;
}
