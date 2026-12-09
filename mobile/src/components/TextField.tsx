import React, { useState } from 'react';
import { KeyboardTypeOptions, Pressable, TextInput, View } from 'react-native';
import { AppText } from './AppText';
import { fonts, radius, useTheme } from '../theme';

type Props = {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  secure?: boolean;
  error?: string | null;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  autoFocus?: boolean;
  onSubmit?: () => void;
};

export function TextField({ label, value, onChangeText, placeholder, secure, error, hint, keyboardType, multiline, autoFocus, onSubmit }: Props) {
  const { colors } = useTheme();
  const [hidden, setHidden] = useState(!!secure);
  const [focused, setFocused] = useState(false);

  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label" style={{ fontSize: 13 }}>
        {label}
      </AppText>
      <View
        style={{
          minHeight: multiline ? 96 : 48,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          paddingHorizontal: 16,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          borderWidth: error || focused ? 2 : 1,
          borderColor: error ? colors.danger : focused ? colors.primary : colors.hair,
        }}
      >
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={hidden}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType={keyboardType}
          multiline={multiline}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={onSubmit}
          style={{ flex: 1, paddingVertical: multiline ? 14 : 0, fontFamily: fonts.sans, fontSize: 15, color: colors.text, minHeight: multiline ? 96 : 46, outlineStyle: 'none' } as any}
        />
        {secure && (
          <Pressable accessibilityRole="button" accessibilityLabel={hidden ? 'Show password' : 'Hide password'} onPress={() => setHidden((h) => !h)} style={{ minHeight: 44, justifyContent: 'center', paddingLeft: 12 }}>
            <AppText variant="caption" color="primaryText" style={{ fontFamily: fonts.sansMedium, fontSize: 13 }}>
              {hidden ? 'Show' : 'Hide'}
            </AppText>
          </Pressable>
        )}
      </View>
      {error ? (
        <AppText variant="caption" accessibilityLiveRegion="polite" style={{ color: colors.danger, fontSize: 12 }}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
