import React from 'react';
import { View } from 'react-native';
import { AppText } from '../components/AppText';
import { BottomSheet } from '../components/BottomSheet';
import { Button } from '../components/Button';
import { Translation } from '../services/translate';
import { fonts, useTheme } from '../theme';

export type TranslationState =
  | { status: 'idle' }
  | { status: 'loading'; word: string }
  | { status: 'ok'; data: Translation }
  | { status: 'error'; word: string; reason: 'offline' | 'notfound' | 'limit' | 'failed' | 'foreign' };

type Props = {
  state: TranslationState;
  saved: boolean;
  onSave: () => void;
  onRetry: () => void;
  onClose: () => void;
};

export function TranslationSheet({ state, saved, onSave, onRetry, onClose }: Props) {
  const { colors } = useTheme();
  if (state.status === 'idle') return null;

  const word = state.status === 'ok' ? state.data.word : state.word;

  return (
    <BottomSheet>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
        <AppText variant="title" style={{ fontSize: 30 }} accessibilityRole="header">
          {word}
        </AppText>
        {state.status === 'ok' && state.data.pos ? (
          <AppText variant="caption" color="muted">
            {state.data.pos}
          </AppText>
        ) : null}
      </View>

      {state.status === 'loading' && (
        <View accessibilityLabel="Translating" accessibilityLiveRegion="polite" style={{ gap: 10, paddingVertical: 6 }}>
          <View style={{ width: 140, height: 24, borderRadius: 8, backgroundColor: colors.border }} />
          <View style={{ width: 300, height: 14, borderRadius: 8, backgroundColor: colors.border }} />
          <View style={{ width: 250, height: 14, borderRadius: 8, backgroundColor: colors.border }} />
          <AppText variant="caption" color="muted">
            Translating…
          </AppText>
        </View>
      )}

      {state.status === 'ok' && (
        <>
          <AppText style={{ fontFamily: fonts.tamil, fontSize: 26, lineHeight: 40 }} color="primaryText">
            {state.data.translation}
          </AppText>
          <AppText color="muted">{state.data.meaning}</AppText>
        </>
      )}

      {state.status === 'error' && (
        <>
          <AppText variant="label" style={{ color: colors.danger }}>
            {state.reason === 'foreign' ? 'Already not English' : state.reason === 'notfound' ? 'No translation found' : state.reason === 'limit' ? 'Daily limit reached' : 'Can’t translate right now'}
          </AppText>
          <AppText color="muted">
            {state.reason === 'foreign'
              ? 'Gist translates English words into Tamil. Tap an English word to see its meaning.'
              : state.reason === 'offline'
              ? 'You’re offline. Check your connection and try again. Words you’ve already translated still work.'
              : state.reason === 'limit'
              ? 'You’ve used your free translations for today. Sign in for more, or come back tomorrow.'
              : state.reason === 'failed'
              ? 'The translation service had a problem. Try again in a moment.'
              : 'We don’t have a Tamil meaning for this word yet.'}
          </AppText>
        </>
      )}

      <View style={{ flexDirection: 'row', gap: 12, marginTop: 12 }}>
        {state.status === 'error' ? (
          <>
            {(state.reason === 'offline' || state.reason === 'failed') && <Button label="Try again" onPress={onRetry} style={{ flex: 2 }} />}
            <Button label="Dismiss" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          </>
        ) : (
          <>
            <Button
              label={saved ? 'Saved to flashcards' : 'Save to flashcards'}
              onPress={onSave}
              style={{ flex: 2, opacity: state.status === 'ok' && !saved ? 1 : 0.5 }}
            />
            <Button label="Highlight" variant="secondary" onPress={() => {}} style={{ flex: 1 }} />
          </>
        )}
      </View>
    </BottomSheet>
  );
}
