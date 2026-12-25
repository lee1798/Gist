import React from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { AppText } from '../components/AppText';
import { BottomSheet } from '../components/BottomSheet';
import { SegmentedControl } from '../components/SegmentedControl';
import { Slider } from '../components/Slider';
import { Icon } from '../components/Icon';
import { useTheme } from '../theme';
import { fontById } from './fonts';
import { ReaderSettings, readingThemes, ReadingTheme, resolveReadingTheme } from './readerSettings';

type Props = { settings: ReaderSettings; onChange: (patch: Partial<ReaderSettings>) => void; onOpenFonts: () => void };

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 44 }}>
      <AppText style={{ width: 104, fontSize: 14 }}>{label}</AppText>
      {children}
    </View>
  );
}

export function SettingsSheet({ settings, onChange, onOpenFonts }: Props) {
  const { colors, scheme } = useTheme();
  const { height } = useWindowDimensions();
  const current = resolveReadingTheme(settings.theme, scheme);
  const themes = Object.keys(readingThemes) as ReadingTheme[];

  return (
    <BottomSheet>
      <ScrollView style={{ maxHeight: height * 0.72 }} contentContainerStyle={{ gap: 8 }} showsVerticalScrollIndicator={false}>
        <AppText variant="label" accessibilityRole="header">
          Reading settings
        </AppText>

        <AppText variant="caption" color="muted">
          Theme
        </AppText>
        <View style={{ flexDirection: 'row', gap: 16, paddingVertical: 2 }}>
          {themes.map((t) => {
            const on = current === t;
            return (
              <Pressable
                key={t}
                accessibilityRole="radio"
                accessibilityLabel={`${readingThemes[t].label} theme`}
                accessibilityState={{ selected: on }}
                onPress={() => onChange({ theme: t })}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: readingThemes[t].bg,
                  borderWidth: on ? 3 : 1,
                  borderColor: on ? colors.primary : colors.hair,
                }}
              />
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Font, ${fontById(settings.font).label}`}
          onPress={onOpenFonts}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}
        >
          <AppText style={{ fontSize: 14 }}>Font</AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <AppText style={{ fontFamily: fontById(settings.font).family, fontSize: 15 }}>{fontById(settings.font).label}</AppText>
            <Icon name="chevron" size={16} color={colors.muted} />
          </View>
        </Pressable>

        <Row label="Size">
          <Slider label="Font size" value={settings.size} onChange={(size) => onChange({ size })} />
        </Row>
        <Row label="Line spacing">
          <Slider label="Line spacing" value={settings.spacing} onChange={(spacing) => onChange({ spacing })} />
        </Row>
        <Row label="Margins">
          <Slider label="Margins" value={settings.margin} onChange={(margin) => onChange({ margin })} />
        </Row>
        <Row label="Brightness">
          <Slider label="Brightness" value={settings.brightness} onChange={(brightness) => onChange({ brightness })} />
        </Row>

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Alignment
        </AppText>
        <SegmentedControl
          label="Text alignment"
          value={settings.align}
          onChange={(align) => onChange({ align })}
          options={[
            { label: 'Left', value: 'left' },
            { label: 'Justify', value: 'justify' },
          ]}
        />

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Page turn
        </AppText>
        <SegmentedControl
          label="Page turn"
          value={settings.pageTurn}
          onChange={(pageTurn) => onChange({ pageTurn })}
          options={[
            { label: 'Pages', value: 'pages' },
            { label: 'Scroll', value: 'scroll' },
          ]}
        />

        {settings.pageTurn === 'pages' && (
          <>
            <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
              Page animation
            </AppText>
            <SegmentedControl
              label="Page animation"
              value={settings.pageAnimation}
              onChange={(pageAnimation) => onChange({ pageAnimation })}
              options={[
                { label: 'Slide', value: 'slide' },
                { label: 'Slide away', value: 'reveal' },
                { label: 'Fade', value: 'fade' },
                { label: 'None', value: 'none' },
              ]}
            />
          </>
        )}

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Clock and battery
        </AppText>
        <SegmentedControl
          label="Clock and battery"
          value={settings.statusLine ? 'on' : 'off'}
          onChange={(v) => onChange({ statusLine: v === 'on' })}
          options={[
            { label: 'Off', value: 'off' },
            { label: 'On', value: 'on' },
          ]}
        />

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Orientation
        </AppText>
        <SegmentedControl
          label="Orientation"
          value={settings.orientation}
          onChange={(orientation) => onChange({ orientation })}
          options={[
            { label: 'Auto', value: 'auto' },
            { label: 'Portrait', value: 'portrait' },
            { label: 'Landscape', value: 'landscape' },
          ]}
        />

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Left-handed taps
        </AppText>
        <SegmentedControl
          label="Left-handed taps"
          value={settings.invertTaps ? 'on' : 'off'}
          onChange={(v) => onChange({ invertTaps: v === 'on' })}
          options={[
            { label: 'Off', value: 'off' },
            { label: 'On', value: 'on' },
          ]}
        />

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Two columns
        </AppText>
        <SegmentedControl
          label="Two columns"
          value={settings.twoColumns ? 'on' : 'off'}
          onChange={(v) => onChange({ twoColumns: v === 'on' })}
          options={[
            { label: 'Off', value: 'off' },
            { label: 'On', value: 'on' },
          ]}
        />

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Hyphenation
        </AppText>
        <SegmentedControl
          label="Hyphenation"
          value={settings.hyphenate ? 'on' : 'off'}
          onChange={(v) => onChange({ hyphenate: v === 'on' })}
          options={[
            { label: 'Off', value: 'off' },
            { label: 'On', value: 'on' },
          ]}
        />

        <AppText variant="caption" color="muted" style={{ marginTop: 4 }}>
          Text only
        </AppText>
        <SegmentedControl
          label="Text only"
          value={settings.textOnly ? 'on' : 'off'}
          onChange={(v) => onChange({ textOnly: v === 'on' })}
          options={[
            { label: 'Off', value: 'off' },
            { label: 'On', value: 'on' },
          ]}
        />
      </ScrollView>
    </BottomSheet>
  );
}
