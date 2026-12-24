import React, { useEffect, useRef } from 'react';
import { Animated, useWindowDimensions, View } from 'react-native';

const BAR = 15;
const GAP = 13;

/** Shown while a book opens: still lines the shape of a page, fading in once. Quick openings never show them. */
export function PageStripes({ background }: { background: string }) {
  const { height } = useWindowDimensions();
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const fade = Animated.timing(opacity, { toValue: 0.22, delay: 600, duration: 200, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [opacity]);

  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Opening book" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: background, overflow: 'hidden', paddingHorizontal: 27, paddingTop: 34 }}>
      <Animated.View style={{ gap: GAP, opacity }}>
        {Array.from({ length: Math.ceil(height / (BAR + GAP)) }, (_, i) => (
          <View key={i} style={{ height: BAR, backgroundColor: '#888888' }} />
        ))}
      </Animated.View>
    </View>
  );
}
