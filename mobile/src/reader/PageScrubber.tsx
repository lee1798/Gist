import Slider from '@react-native-community/slider';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from '../components/AppText';

const MODES = ['pages', 'percent', 'none'] as const;
let remembered = 0; // the choice lasts while the app is running

/** The line at the foot of the page. Tapping it switches between page number, percent read and nothing. */
export function PageFooter({ place, places, progress, color, bottom }: { place: number; places: number; progress: number; color: string; bottom: number }) {
  const [mode, setMode] = useState(remembered);
  const text = MODES[mode] === 'pages' ? `${place + 1} / ${places}` : MODES[mode] === 'percent' ? `${Math.round(progress * 100)} %` : ' ';
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Change page information" onPress={() => { remembered = (mode + 1) % MODES.length; setMode(remembered); }} hitSlop={10} style={{ minWidth: 100, alignItems: 'center', gap: 2 }}>
        <AppText variant="caption" style={{ color, fontSize: 11, lineHeight: 14, opacity: 0.6 }}>{text}</AppText>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {MODES.map((m, i) => (
            <View key={m} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color, opacity: i === mode ? 0.7 : 0.25 }} />
          ))}
        </View>
      </Pressable>
    </View>
  );
}

/**
 * Android's own slider over every page of the book. The number follows the finger; the book moves only on release.
 * A long book has many pages per millimetre, so the arrows step one page, and the last jump can be undone.
 */
export function PageSlider({ place, places, color, onJump }: { place: number; places: number; color: string; onJump: (place: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const [from, setFrom] = useState<number | null>(null);
  const shown = drag ?? place;
  const last = Math.max(places - 1, 1);

  const step = (by: number) => onJump(Math.min(places - 1, Math.max(0, place + by)));
  const arrow = (label: string, glyph: string, by: number) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => step(by)} style={{ width: 40, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <AppText style={{ color, fontSize: 24 }}>{glyph}</AppText>
    </Pressable>
  );

  return (
    <View>
      <AppText variant="caption" style={{ textAlign: 'center' }}>{`${shown + 1} / ${places}`}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {arrow('Previous page', '‹', -1)}
        <Slider
          testID="page-slider"
          accessibilityLabel="Page in book"
          style={{ flex: 1, height: 44 }}
          minimumValue={0}
          maximumValue={last}
          step={1}
          value={place}
          minimumTrackTintColor={color}
          maximumTrackTintColor="#888888"
          thumbTintColor={color}
          onValueChange={(n) => setDrag(Math.round(n))}
          onSlidingStart={() => setDrag(place)}
          onSlidingComplete={(n) => {
            const to = Math.round(n);
            setDrag(null);
            if (to !== place) {
              setFrom(place);
              onJump(to);
            }
          }}
        />
        {arrow('Next page', '›', 1)}
      </View>
      {from !== null && from !== place && (
        <Pressable accessibilityRole="button" onPress={() => { onJump(from); setFrom(null); }} style={{ alignSelf: 'center', padding: 8 }}>
          <AppText variant="caption" style={{ color }}>{`Back to page ${from + 1}`}</AppText>
        </Pressable>
      )}
    </View>
  );
}
