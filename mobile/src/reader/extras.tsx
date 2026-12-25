import { File, Paths } from 'expo-file-system';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text, TextInput, useWindowDimensions, View } from 'react-native';

const card = { position: 'absolute', left: 16, right: 16, bottom: 90, padding: 16, borderRadius: 14, backgroundColor: '#fff', gap: 10 } as const;
const Btn = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingVertical: 8 }}>
    <Text style={{ fontWeight: '600', color: '#5B2A6E' }}>{label}</Text>
  </Pressable>
);

/** `place` is 0-based; the box shows and takes 1-based page numbers. */
export function GoToPage({ places, onJump }: { places: number; onJump: (place: number) => void }) {
  const [value, setValue] = useState('');
  const go = () => {
    const n = parseInt(value, 10);
    if (n >= 1 && n <= places) onJump(n - 1);
    setValue('');
  };
  return <TextInput accessibilityLabel="Go to page" keyboardType="number-pad" returnKeyType="go" placeholder={`Go to page (1–${places})`} placeholderTextColor="#888" value={value} onChangeText={setValue} onSubmitEditing={go} />;
}

/** Shows once per opening, within the last 5 pages of a book longer than 10 pages. */
export function FinishedPanel({ place, places, onLibrary }: { place: number | null; places: number | null; onLibrary: () => void }) {
  const [closed, setClosed] = useState(false);
  if (closed || place == null || !places || places <= 10 || place < places - 5) return null;
  return (
    <View style={card}>
      <Text style={{ fontSize: 18, fontWeight: '700' }}>🎉 You’ve nearly finished this book</Text>
      <Btn label="Back to library" onPress={onLibrary} />
      <Btn label="Keep reading" onPress={() => setClosed(true)} />
    </View>
  );
}

/** A first-time tip. Once dismissed it never appears again. */
export function Hint({ id, text }: { id: string; text: string }) {
  const [show, setShow] = useState(false);
  const file = () => new File(Paths.document, `hint-${id}`);
  useEffect(() => {
    try { setShow(!file().exists); } catch { /* no hint */ }
  }, [id]);
  if (!show) return null;
  return (
    <View style={card}>
      <Text>{text}</Text>
      <Btn label="Got it" onPress={() => { setShow(false); try { file().create(); } catch { /* shows again next time */ } }} />
    </View>
  );
}

function Flake({ index }: { index: number }) {
  const { width, height } = useWindowDimensions();
  const fall = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(fall, { toValue: 1, duration: 6000 + ((index * 977) % 5000), easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [fall, index]);
  const translateY = fall.interpolate({ inputRange: [0, 1], outputRange: [-20, height] });
  return <Animated.Text style={{ position: 'absolute', left: (index * 137) % width, color: '#9CC3E6', fontSize: 10 + (index % 4) * 3, transform: [{ translateY }] }}>❄</Animated.Text>;
}

/** 23 December to 7 January only, with a New Year greeting. */
export function Snowfall({ now = new Date() }: { now?: Date }) {
  const season = (now.getMonth() === 11 && now.getDate() >= 23) || (now.getMonth() === 0 && now.getDate() <= 7);
  if (!season) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
      {Array.from({ length: 24 }, (_, i) => <Flake key={i} index={i} />)}
      <Text style={{ position: 'absolute', top: 110, alignSelf: 'center', color: '#5B8DBE' }}>Happy New Year!</Text>
    </View>
  );
}
