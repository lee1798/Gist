import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { fontOptions } from '../reader/fonts';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { RootStackParamList } from '../navigation/types';
import { fonts, radius, useTheme } from '../theme';

export function FontPickerScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'FontPicker'>) {
  const { colors } = useTheme();
  const { settings, patch } = useReaderSettings();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Font" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 8 }}>
        {fontOptions.map((f) => {
          const on = settings.font === f.id;
          return (
            <Pressable
              key={f.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={f.label}
              onPress={() => patch({ font: f.id })}
              style={{ minHeight: 76, padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 14, backgroundColor: on ? colors.tint : colors.surface, borderWidth: on ? 2 : 1, borderColor: on ? colors.primary : colors.border }}
            >
              <View style={{ gap: 4 }}>
                <AppText variant="caption" color="muted" style={{ fontFamily: fonts.sansMedium }}>
                  {f.label}
                </AppText>
                <AppText style={{ fontFamily: f.family, fontSize: 20, lineHeight: 28 }}>The quick brown fox</AppText>
              </View>
              {on && <Icon name="check" color={colors.primaryText} />}
            </Pressable>
          );
        })}
        <View style={{ padding: 14, borderRadius: radius.md, backgroundColor: colors.surface2 }}>
          <AppText variant="caption" color="muted">
            Tamil words in translations always use Noto Sans Tamil.
          </AppText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
