import React from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { ProgressBar } from './ProgressBar';

export const importSteps = ['Reading the file', 'Checking it is an EPUB', 'Saving it on this phone', 'Getting the cover'];

/** The steps of adding a book, with a progress bar and a way to stop. */
export function ImportProgress({ step, onCancel }: { step: number; onCancel: () => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLiveRegion="polite" style={{ width: '86%', maxWidth: 360, gap: 16 }}>
      <AppText variant="title">Adding your book</AppText>
      <ProgressBar value={Math.max(0, step - 1) / importSteps.length + 0.1} height={8} />
      <View style={{ gap: 10 }}>
        {importSteps.map((label, i) => {
          const n = i + 1;
          const done = step > n;
          const now = step === n;
          return (
            <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <AppText color={done ? 'primaryText' : now ? undefined : 'muted'} style={{ width: 20, textAlign: 'center' }}>
                {done ? '✓' : now ? '•' : '○'}
              </AppText>
              <AppText color={now || done ? undefined : 'muted'}>{label}</AppText>
            </View>
          );
        })}
      </View>
      <AppText variant="caption" color="muted">
        Big books with many images can take a minute or two.
      </AppText>
      <Button label="Cancel" variant="secondary" onPress={onCancel} />
    </View>
  );
}
