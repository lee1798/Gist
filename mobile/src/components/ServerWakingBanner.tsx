import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useServerWaking } from '../api/slowNotice';
import { Banner } from './Banner';

/** Shown over the top of the app while the server is slow to answer. */
export function ServerWakingBanner() {
  const waking = useServerWaking();
  const insets = useSafeAreaInsets();
  if (!waking) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top, left: 0, right: 0, zIndex: 50 }}>
      <Banner message="Waking the server. This can take up to a minute the first time." />
    </View>
  );
}
