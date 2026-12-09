import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSync } from '../sync/SyncProvider';
import { useTheme } from '../theme';
import { AppText } from './AppText';
import { Button } from './Button';

/** Shown when someone signs in on a phone that holds another account's data. */
export function AccountSwitchPrompt() {
  const { pendingSwitch, resolveAccountSwitch, cancelAccountSwitch } = useSync();
  const { colors } = useTheme();
  const [busy, setBusy] = useState(false);
  if (!pendingSwitch) return null;

  const choose = async (choice: 'clean' | 'keep') => {
    if (busy) return;
    setBusy(true);
    await resolveAccountSwitch(choice);
    setBusy(false);
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={cancelAccountSwitch}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <View accessibilityViewIsModal style={{ width: '100%', maxWidth: 420, borderRadius: 20, padding: 20, gap: 14, backgroundColor: colors.surface }}>
          <AppText variant="heading" style={{ fontSize: 20 }}>
            Another account’s data is on this phone
          </AppText>
          <AppText color="muted">
            This phone has books, words and notes from {pendingSwitch.from}. You are signing in as {pendingSwitch.to}.
          </AppText>
          <AppText color="muted">
            Start clean removes the other account’s data from this phone. Keep this data adds it to {pendingSwitch.to}.
          </AppText>
          <Button label={busy ? 'Please wait…' : 'Start clean'} onPress={() => choose('clean')} />
          <Button label="Keep this data" variant="secondary" onPress={() => choose('keep')} />
          <Pressable accessibilityRole="button" onPress={cancelAccountSwitch} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
            <AppText variant="label" color="muted">
              Cancel and sign out
            </AppText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
