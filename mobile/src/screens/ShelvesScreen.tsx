import React from 'react';
import { FlatList, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { ScreenHeader } from '../components/ScreenHeader';
import { MAX_SHELF_NAME } from '../interactors/shelves/shelves';
import { RootStackParamList } from '../navigation/types';
import { useShelvesPresenter } from '../presenters/useShelvesPresenter';
import { radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Shelves'>;

/** Make, rename and delete shelves. This file only draws; the logic is in useShelvesPresenter. */
export function ShelvesScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const p = useShelvesPresenter(navigation);
  const input = { minHeight: 44, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 14, color: colors.text } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Shelves" onBack={p.close} />
      <FlatList
        data={p.rows}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ padding: 24, paddingTop: 8, gap: 12 }}
        ListHeaderComponent={
          <View style={{ gap: 8, marginBottom: 8 }}>
            <AppText color="muted">Group your books, like “Tamil” or “To read”. A book can be on more than one shelf. Removing a shelf never removes its books.</AppText>
            <TextInput accessibilityLabel="New shelf name" placeholder="New shelf name" placeholderTextColor={colors.muted} value={p.newName} onChangeText={p.setNewName} maxLength={MAX_SHELF_NAME + 10} onSubmitEditing={p.addShelf} style={input} />
            {p.newError ? (
              <AppText accessibilityRole="alert" variant="caption" style={{ color: colors.danger }}>
                {p.newError}
              </AppText>
            ) : null}
            <Button label="Add shelf" onPress={p.addShelf} />
          </View>
        }
        ListEmptyComponent={
          <AppText color="muted" style={{ textAlign: 'center', paddingTop: 16 }}>
            No shelves yet.
          </AppText>
        }
        renderItem={({ item: r }) => (
          <View style={{ padding: 14, gap: 10, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            {p.editingId === r.id ? (
              <>
                <TextInput accessibilityLabel="Shelf name" value={p.editName} onChangeText={p.setEditName} autoFocus maxLength={MAX_SHELF_NAME + 10} onSubmitEditing={p.saveRename} style={input} />
                {p.editError ? (
                  <AppText accessibilityRole="alert" variant="caption" style={{ color: colors.danger }}>
                    {p.editError}
                  </AppText>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Button label="Save" onPress={p.saveRename} style={{ flex: 1 }} />
                  <Button label="Cancel" variant="secondary" onPress={p.cancelRename} style={{ flex: 1 }} />
                </View>
              </>
            ) : p.deletingId === r.id ? (
              <>
                <AppText>Delete “{r.name}”? The books stay in your library.</AppText>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Button label="Delete shelf" onPress={p.confirmDelete} style={{ flex: 1 }} />
                  <Button label="Keep" variant="secondary" onPress={p.cancelDelete} style={{ flex: 1 }} />
                </View>
              </>
            ) : (
              <>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                  <AppText variant="heading" numberOfLines={1} style={{ fontSize: 18, flex: 1 }}>
                    {r.name}
                  </AppText>
                  <AppText variant="caption" color="muted">
                    {r.countLabel}
                  </AppText>
                </View>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <Button label={`Rename ${r.name}`} variant="secondary" onPress={() => p.startRename(r.id)} style={{ flex: 1 }} />
                  <Button label={`Delete ${r.name}`} variant="secondary" onPress={() => p.askDelete(r.id)} style={{ flex: 1 }} />
                </View>
              </>
            )}
          </View>
        )}
      />
    </SafeAreaView>
  );
}
