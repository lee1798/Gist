import React, { useState } from 'react';
import { Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { api, serverConfigured } from '../api/session';
import { useRepo } from '../db/RepoContext';
import { emptySyncState } from '../sync/engine';
import { useAuth } from '../auth/AuthProvider';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { RootStackParamList } from '../navigation/types';
import { useReaderSettings } from '../reader/ReaderSettingsProvider';
import { useSync } from '../sync/SyncProvider';
import { fonts, radius, ThemeMode, useTheme } from '../theme';

const modeLabel: Record<ThemeMode, string> = { system: 'Match phone', light: 'Light', dark: 'Dark' };
const nextMode: Record<ThemeMode, ThemeMode> = { system: 'light', light: 'dark', dark: 'system' };

function Row({ label, value, onPress, first }: { label: string; value: string; onPress?: () => void; first?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={`${label}, ${value}`}
      disabled={!onPress}
      onPress={onPress}
      style={{ minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: first ? 0 : 1, borderTopColor: colors.border }}
    >
      <AppText>{label}</AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <AppText color="muted">{value}</AppText>
        {onPress && <Icon name="chevron" size={16} color={colors.muted} />}
      </View>
    </Pressable>
  );
}

export function AccountScreen() {
  const { colors, mode, setMode } = useTheme();
  const { email, signedIn, signOut } = useAuth();
  const { status, lastSyncedAt, syncNow } = useSync();
  const { settings, patch } = useReaderSettings();
  const { state: notes } = useAnnotations();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const repo = useRepo();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const failed = (e: unknown) => setMessage(e instanceof Error && e.message ? e.message : 'That did not work. Try again.');

  const exportData = () => {
    setMessage(null);
    api.exportData().then((d) => Share.share({ message: JSON.stringify(d, null, 2) })).catch(failed);
  };
  const deleteAccount = async () => {
    setMessage(null);
    try {
      await api.deleteAccount(password);
      await repo.saveSync(email!, emptySyncState); // so a new account with this email starts clean
      signOut();
      navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
    } catch (e) {
      failed(e);
    }
  };

  const syncText =
    status === 'syncing' ? 'Syncing…' : status === 'offline' ? 'Offline. Will sync later.' : status === 'failed' ? 'Last sync failed' : lastSyncedAt ? 'Synced just now' : 'Not synced yet';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 16 }}>
        <View style={{ height: 44, justifyContent: 'center' }}>
          <AppText variant="title" accessibilityRole="header">
            Account
          </AppText>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
            {signedIn ? (
              <AppText style={{ fontFamily: fonts.serifBold, fontSize: 24, color: colors.onPrimary }}>{email![0].toUpperCase()}</AppText>
            ) : (
              <Icon name="user" size={26} color={colors.onPrimary} />
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <AppText variant="label" numberOfLines={1}>
              {signedIn ? email : 'Using Gist without an account'}
            </AppText>
            {signedIn ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: status === 'failed' ? colors.danger : colors.primary }} />
                <AppText variant="caption" color="muted">
                  {syncText}
                </AppText>
              </View>
            ) : (
              <AppText variant="caption" color="muted">
                Your words are only on this phone.
              </AppText>
            )}
          </View>
        </View>

        {!signedIn && <Button label="Sign in to back up your words" onPress={() => navigation.navigate('SignIn')} />}

        <View style={{ borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
          <Row first label="Translate to" value="Tamil" />
          <Row label="Text alignment" value={settings.align === 'left' ? 'Left' : 'Justify'} onPress={() => patch({ align: settings.align === 'left' ? 'justify' : 'left' })} />
          <Row label="Appearance" value={modeLabel[mode]} onPress={() => setMode(nextMode[mode])} />
          <Row label="Daily translations" value={signedIn ? 'Unlimited' : '30 per day'} />
          <Row label="Shelves" value="" onPress={() => navigation.navigate('Shelves')} />
          <Row label="Reading statistics" value="" onPress={() => navigation.navigate('Stats')} />
          <Row label="Quotes" value={String(notes.highlights.length)} onPress={() => navigation.navigate('Quotes')} />
          <Row label="Backup and restore" value="" onPress={() => navigation.navigate('Backup')} />
        </View>

        {signedIn && (
          <>
            <Button label={status === 'syncing' ? 'Syncing…' : 'Sync now'} variant="secondary" onPress={syncNow} />
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                signOut();
                navigation.reset({ index: 0, routes: [{ name: 'Welcome' }] });
              }}
              style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <AppText variant="label" style={{ color: colors.danger }}>
                Log out
              </AppText>
            </Pressable>
            {serverConfigured && (
              <>
                <Button label="Export my data" variant="secondary" onPress={exportData} />
                {confirming ? (
                  <View style={{ gap: 12 }}>
                    <AppText color="muted">This removes your account and cloud copy for good. Data on this phone stays.</AppText>
                    <TextInput accessibilityLabel="Password" placeholder="Your password" placeholderTextColor={colors.muted} secureTextEntry value={password} onChangeText={setPassword} style={{ minHeight: 44, paddingHorizontal: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, color: colors.text }} />
                    <Button label="Delete my account" onPress={deleteAccount} />
                    <Button label="Keep my account" variant="secondary" onPress={() => { setConfirming(false); setPassword(''); setMessage(null); }} />
                  </View>
                ) : (
                  <Button label="Delete account…" variant="secondary" onPress={() => setConfirming(true)} />
                )}
                {message && <AppText style={{ color: colors.danger }}>{message}</AppText>}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
