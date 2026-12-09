import React, { useRef, useState } from 'react';
import { PanResponder, View } from 'react-native';
import { useTheme } from '../theme';

type Props = { value: number; onChange: (value: number) => void; label: string };

/** Simple slider, value from 0 to 1. Drag or tap the track. */
export function Slider({ value, onChange, label }: Props) {
  const { colors } = useTheme();
  const trackRef = useRef<React.ComponentRef<typeof View>>(null);
  const left = useRef(0);
  const width = useRef(1);
  const callback = useRef(onChange);
  callback.current = onChange;
  const [w, setW] = useState(0);

  const set = (pageX: number) => {
    const v = Math.max(0, Math.min(1, (pageX - left.current) / width.current));
    callback.current(v);
  };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => set(e.nativeEvent.pageX),
      onPanResponderMove: (e) => set(e.nativeEvent.pageX),
    }),
  ).current;

  const measure = () => {
    trackRef.current?.measureInWindow((x, _y, wd) => {
      left.current = x;
      width.current = wd || 1;
    });
  };

  return (
    <View
      ref={trackRef}
      {...pan.panHandlers}
      onLayout={(e) => {
        setW(e.nativeEvent.layout.width);
        measure();
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(value * 100) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        const d = e.nativeEvent.actionName === 'increment' ? 0.1 : -0.1;
        onChange(Math.max(0, Math.min(1, value + d)));
      }}
      style={{ flex: 1, height: 44, justifyContent: 'center' }}
    >
      <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border }}>
        <View style={{ width: `${value * 100}%`, height: 4, borderRadius: 2, backgroundColor: colors.primary }} />
      </View>
      <View
        style={{
          position: 'absolute',
          top: 12,
          left: value * Math.max(0, w - 20),
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: colors.primary,
          borderWidth: 2,
          borderColor: colors.surface,
        }}
      />
    </View>
  );
}
