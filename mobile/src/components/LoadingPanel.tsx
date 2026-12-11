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

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.1] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={message} style={{ alignItems: 'center', gap: 16, paddingHorizontal: 32 }}>
      <Animated.View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, opacity: reduce ? 0.8 : opacity, transform: [{ scale: reduce ? 1 : scale }] }} />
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
