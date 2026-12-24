import React, { useEffect, useRef, useState } from 'react';
import { Animated, View } from 'react-native';
import { useTheme } from '../theme';
import { useReduceMotion } from '../ui/useReduceMotion';
import { AppText } from './AppText';
import { Button } from './Button';

/** A soft pulsing mark with a message. After a while it says that big books take longer. */
export function LoadingPanel({ message, slowHint = 'Large books can take a minute or two.', onCancel }: { message: string; slowHint?: string; onCancel?: () => void }) {
  const { colors } = useTheme();
  const reduce = useReduceMotion();
  const pulse = useRef(new Animated.Value(0)).current;
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setSlow(true), 10_000);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, pulse]);

  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] });
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={message} style={{ alignItems: 'center', gap: 16, paddingHorizontal: 32 }}>
      {/* Grey lines shaped like a page of text */}
      <Animated.View style={{ width: 220, gap: 10, opacity: reduce ? 0.4 : opacity }}>
        {(['100%', '92%', '96%', '85%', '60%'] as const).map((width) => (
          <View key={width} style={{ width, height: 12, borderRadius: 6, backgroundColor: colors.primary }} />
        ))}
      </Animated.View>
      <AppText>{message}</AppText>
      {onCancel && <Button label="Cancel" variant="secondary" onPress={onCancel} style={{ minWidth: 140 }} />}
      {slow && (
        <AppText color="muted" variant="caption" style={{ textAlign: 'center' }}>
          {slowHint}
        </AppText>
      )}
    </View>
  );
}
