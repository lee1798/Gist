import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { Icon } from './Icon';
import { useTheme } from '../theme';

type Props = { title?: string; onBack: () => void; right?: React.ReactNode; closeIcon?: boolean };

/** Back button, centred title, optional right-hand element. */
export function ScreenHeader({ title, onBack, right, closeIcon }: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ height: 56, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel={closeIcon ? 'Close' : 'Back'} onPress={onBack} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={closeIcon ? 'close' : 'back'} color={colors.text} />
      </Pressable>
      {title ? (
        <AppText variant="label" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>
          {title}
        </AppText>
      ) : (
        <View style={{ flex: 1 }} />
      )}
      <View style={{ width: 44, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}
