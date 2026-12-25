import React, { useMemo, useState } from 'react';
import { PanResponder, Pressable, Text, View } from 'react-native';

export type Action = { label: string; onPress: () => void };

/** Swipe left to show the action buttons, right to hide them. */
export function SwipeRow({ actions, children }: { actions: Action[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 20 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_, g) => setOpen(g.dx < 0),
        onPanResponderTerminationRequest: () => false,
      }),
    [],
  );
  return (
    <View {...pan.panHandlers} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>{children}</View>
      {open &&
        actions.map((a) => (
          <Pressable key={a.label} accessibilityRole="button" style={{ padding: 10 }} onPress={() => { setOpen(false); a.onPress(); }}>
            <Text style={{ fontWeight: '600' }}>{a.label}</Text>
          </Pressable>
        ))}
    </View>
  );
}
