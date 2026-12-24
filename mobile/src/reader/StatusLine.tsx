import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Battery from 'expo-battery';
import { AppText } from '../components/AppText';
import { msUntilNextMinute, statusLineText } from '../interactors/reader/statusLine';

/** The small clock and battery line at the foot of the page. Only mounted while the setting is on, so nothing is read or updated otherwise. */
export function StatusLine({ color, bottom }: { color: string; bottom: number }) {
  const [now, setNow] = useState(() => new Date());
  const level = Battery.useBatteryLevel();
  const state = Battery.useBatteryState();

  // Update when the minute changes, not on a fixed poll.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const d = new Date();
      setNow(d);
      timer = setTimeout(tick, msUntilNextMinute(d));
    };
    timer = setTimeout(tick, msUntilNextMinute(new Date()));
    return () => clearTimeout(timer);
  }, []);

  const text = statusLineText(now, { level, charging: state === Battery.BatteryState.CHARGING });
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'flex-end', paddingRight: 16 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <AppText variant="caption" style={{ color, fontSize: 11, opacity: 0.6 }}>
        {text}
      </AppText>
    </View>
  );
}
