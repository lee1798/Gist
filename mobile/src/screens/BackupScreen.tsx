import React from 'react';
import { ScrollView, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { RootStackParamList } from '../navigation/types';
import { useBackupPresenter } from '../presenters/useBackupPresenter';
import { radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Backup'>;

/** Save and restore the reader's data as one file. This file only draws; the logic is in useBackupPresenter. */
export function BackupScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const p = useBackupPresenter(navigation);
  const card = { padding: 16, gap: 10, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Backup and restore" onBack={p.close} />
      <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 16 }}>
        <View style={card}>
          <AppText variant="heading">Back up</AppText>
          <AppText color="muted">
            Saves your reading places, words, highlights, bookmarks, shelves, reading time and reading settings in one file. Book files are not included, so keep your EPUBs.
          </AppText>
          <Button label={p.busy === 'saving' ? 'Preparing…' : 'Back up now'} onPress={p.saveBackup} disabled={p.busy !== null} />
        </View>

        <View style={card}>
          <AppText variant="heading">Restore</AppText>
          <AppText color="muted">Choose a backup file made by Gist. It is added to this phone and nothing here is deleted.</AppText>
          {p.pendingDescription ? (
            <View style={{ gap: 10 }}>
              <AppText variant="label">{p.pendingDescription}</AppText>
              <AppText color="muted" variant="caption">
                Your reading settings will be replaced by the ones in the backup. Books come back asking for their file the first time you open them.
              </AppText>
              <Button label="Restore" onPress={p.confirmRestore} />
              <Button label="Cancel" variant="secondary" onPress={p.cancelRestore} />
            </View>
          ) : (
            <Button label={p.busy === 'reading' ? 'Reading file…' : 'Choose a backup file'} variant="secondary" onPress={p.chooseFile} disabled={p.busy !== null} />
          )}
        </View>

        {p.message && (
          <AppText accessibilityRole="alert" style={{ color: p.message.kind === 'error' ? colors.danger : colors.text }}>
            {p.message.text}
          </AppText>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
