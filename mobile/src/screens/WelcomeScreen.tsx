import React from 'react';
import { View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useRepo } from '../db/RepoContext';
import { RootStackParamList } from '../navigation/types';
import { useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

export function WelcomeScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const repo = useRepo();
  const continueAsGuest = () => {
    repo.saveGuest().catch((e) => console.warn('Saving failed', e));
    navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: 24, alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <View style={{ width: 88, height: 88, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="book" size={44} color={colors.onPrimary} />
      </View>
      <AppText variant="title" style={{ fontSize: 32, textAlign: 'center' }} accessibilityRole="header">
        Gist
      </AppText>
      <AppText color="muted" style={{ fontSize: 16, lineHeight: 24, textAlign: 'center', maxWidth: 300 }}>
        Read English books. Tap any word to see its Tamil meaning.
      </AppText>
      <View style={{ alignSelf: 'stretch', gap: 12, marginTop: 24 }}>
        <Button label="Sign in to sync" onPress={() => navigation.navigate('SignIn')} />
        <Button label="Continue without account" variant="secondary" onPress={continueAsGuest} />
      </View>
      <AppText variant="caption" color="muted" style={{ textAlign: 'center', maxWidth: 300, lineHeight: 20 }}>
        Your books stay on your phone. An account only backs up your words and progress.
      </AppText>
    </SafeAreaView>
  );
}
