import React, { useRef, useState } from 'react';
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

/** A slider over every page of the book. It jumps when the finger lifts. */
export function PageSlider({ place, places, color, onJump }: { place: number; places: number; color: string; onJump: (place: number) => void }) {
  const [drag, setDrag] = useState<number | null>(null);
  const width = useRef(1);
  const start = useRef({ x: 0, page: 0 });
  const shown = drag ?? place;
  const last = Math.max(places - 1, 1);
  const clamp = (n: number) => Math.min(places - 1, Math.max(0, Math.round(n)));

  return (
    <View>
      <AppText variant="caption" style={{ textAlign: 'center' }}>{`${shown + 1} / ${places}`}</AppText>
      <View
        testID="page-slider"
        accessibilityRole="adjustable"
        accessibilityValue={{ min: 1, max: places, now: shown + 1 }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onJump(clamp(place + (e.nativeEvent.actionName === 'increment' ? 1 : -1)))}
        onLayout={(e) => { width.current = e.nativeEvent.layout.width || 1; }}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => {
          const x = e.nativeEvent.locationX;
          const page = clamp((x / width.current) * last);
          start.current = { x: e.nativeEvent.pageX, page };
          setDrag(page);
        }}
        onResponderMove={(e) => setDrag(clamp(start.current.page + ((e.nativeEvent.pageX - start.current.x) / width.current) * last))}
        onResponderRelease={() => { if (drag !== null) onJump(drag); setDrag(null); }}
        onResponderTerminate={() => setDrag(null)}
        style={{ height: 44, justifyContent: 'center' }}
      >
        {/* Children ignore touches, so the touch position is always measured from the track itself */}
        <View pointerEvents="none" style={{ height: 3, borderRadius: 2, backgroundColor: '#888888' }}>
          <View style={{ position: 'absolute', top: -7, left: `${(shown / last) * 100}%`, marginLeft: -8, width: 17, height: 17, borderRadius: 9, backgroundColor: color }} />
        </View>
      </View>
    </View>
  );
}
