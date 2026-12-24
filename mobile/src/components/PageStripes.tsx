import React, { useEffect, useRef } from 'react';
import { Animated, Easing, useWindowDimensions, View } from 'react-native';
import { useReduceMotion } from '../ui/useReduceMotion';

const BAR = 16;
const GAP = 12;

/** Shown while a book opens: lines the shape of a page with a soft light passing through them. Quick openings never show them. */
export function PageStripes({ background }: { background: string }) {
  const reduce = useReduceMotion();
  const sweep = useRef(new Animated.Value(0)).current;
  const { width, height } = useWindowDimensions();
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const fade = Animated.timing(opacity, { toValue: 1, delay: 600, duration: 200, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [opacity]);

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(sweep, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.ease), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce, sweep]);

  const band = width * 0.5;
  const translateX = sweep.interpolate({ inputRange: [0, 1], outputRange: [-band, width] });

  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Opening book" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: background, overflow: 'hidden', paddingHorizontal: 28, paddingTop: 34 }}>
      <Animated.View style={{ gap: GAP, opacity }}>
        {Array.from({ length: Math.ceil(height / (BAR + GAP)) }, (_, i) => (
          <View key={i} style={{ height: BAR, overflow: 'hidden' }}>
            <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#888888', opacity: 0.22 }} />
            {!reduce && (
              // Three strips of rising and falling strength make a soft edge without another library
              <Animated.View style={{ flexDirection: 'row', width: band, height: BAR, transform: [{ translateX }] }}>
                {[0.08, 0.2, 0.08].map((strength, part) => (
                  <View key={part} style={{ flex: 1, backgroundColor: '#888888', opacity: strength }} />
                ))}
              </Animated.View>
            )}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}
