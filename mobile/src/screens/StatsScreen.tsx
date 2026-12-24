import React from 'react';
import { ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { ScreenHeader } from '../components/ScreenHeader';
import { RootStackParamList } from '../navigation/types';
import { useStatsPresenter } from '../presenters/useStatsPresenter';
import { fonts, radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Stats'>;

const CHART_HEIGHT = 96;

/** Time read, pages and streak. This file only draws; the logic is in useStatsPresenter. */
export function StatsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const p = useStatsPresenter(navigation);
  const card = { padding: 16, gap: 6, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Reading statistics" onBack={p.close} />
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 16 }}>
        <View style={[card, { alignItems: 'center', paddingVertical: 24 }]} accessibilityLabel={`Reading streak: ${p.streak}. ${p.streakNote}`}>
          <AppText variant="caption" color="muted">
            Reading streak
          </AppText>
          <AppText style={{ fontFamily: fonts.serif, fontSize: 40, lineHeight: 48 }}>{p.streak}</AppText>
          <AppText color="muted" style={{ textAlign: 'center' }}>
            {p.streakNote}
          </AppText>
        </View>

        {p.empty && (
          <AppText color="muted" style={{ textAlign: 'center' }}>
            Open a book and read for a while. Your time and pages appear here.
          </AppText>
        )}

        {p.tiles.map((t) => (
          <View key={t.key} style={card} accessibilityLabel={`${t.title}: ${t.time}, ${t.pages}${t.note ? `. ${t.note}` : ''}`}>
            <AppText variant="label">{t.title}</AppText>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <AppText variant="heading">{t.time}</AppText>
              <AppText color="muted">{t.pages}</AppText>
            </View>
            {t.note ? (
              <AppText variant="caption" color="muted">
                {t.note}
              </AppText>
            ) : null}
          </View>
        ))}

        <View style={card}>
          <AppText variant="label">Last 7 days</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', height: CHART_HEIGHT + 24, paddingTop: 8 }}>
            {p.bars.map((b) => (
              <View key={b.day} accessible accessibilityLabel={b.description} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 6 }}>
                <View style={{ width: 20, height: Math.max(4, Math.round(b.fraction * CHART_HEIGHT)), borderRadius: 6, backgroundColor: b.fraction > 0 ? colors.primary : colors.border }} />
                <AppText variant="caption" color="muted" style={{ fontSize: 11 }}>
                  {b.label}
                </AppText>
              </View>
            ))}
          </View>
        </View>

        <AppText variant="caption" color="muted" style={{ textAlign: 'center' }}>
          Time counts while you turn pages, up to two minutes between turns. A day counts for your streak from one minute of reading.
        </AppText>
      </ScrollView>
    </SafeAreaView>
  );
}
