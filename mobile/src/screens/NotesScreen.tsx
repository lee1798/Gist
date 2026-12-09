import React, { useState } from 'react';
import { Pressable, ScrollView, View, TextInput } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAnnotations } from '../annotations/AnnotationsProvider';
import { bookmarksFor, highlightsFor } from '../annotations/reducer';
import { AppText } from '../components/AppText';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { UnderlineTabs } from '../components/UnderlineTabs';
import { useFlashcards } from '../flashcards/FlashcardsProvider';
import { RootStackParamList } from '../navigation/types';
import { fonts, radius, useTheme } from '../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'Notes'>;
type Tab = 'bookmarks' | 'highlights' | 'words';

const paragraphOf = (key: string) => parseInt(key.split('-')[0], 10) || 0;

export function NotesScreen({ route, navigation }: Props) {
  const { bookId } = route.params;
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const { colors } = useTheme();
  const { state, dispatch } = useAnnotations();
  const { state: flash } = useFlashcards();
  const [tab, setTab] = useState<Tab>('bookmarks');

  const bookmarks = bookmarksFor(state, bookId);
  const highlights = highlightsFor(state, bookId);
  const words = flash.cards;

  const jump = (key: string) =>
    navigation.navigate('Reader', { bookId, ...(key.startsWith('epubcfi') ? { jumpToCfi: key } : { jumpToParagraph: paragraphOf(key) }) });
  const card = { padding: 14, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border } as const;
  const empty = (title: string, text: string) => (
    <View style={{ alignItems: 'center', gap: 8, paddingVertical: 48 }}>
      <AppText variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      <AppText color="muted" style={{ textAlign: 'center', maxWidth: 280 }}>
        {text}
      </AppText>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title="Bookmarks & notes" onBack={() => navigation.goBack()} />
      <UnderlineTabs
        value={tab}
        onChange={setTab}
        tabs={[
          { key: 'bookmarks', label: 'Bookmarks' },
          { key: 'highlights', label: 'Highlights' },
          { key: 'words', label: 'Words' },
        ]}
      />
      <ScrollView contentContainerStyle={{ padding: 24, gap: 12 }}>
        {tab === 'bookmarks' &&
          (bookmarks.length === 0
            ? empty('No bookmarks yet', 'Tap the bookmark icon while reading to save your place.')
            : bookmarks.map((b) => (
                <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={`Bookmark, ${b.label}. ${b.excerpt}`} onPress={() => jump(b.locationKey)} style={[card, { flexDirection: 'row', alignItems: 'flex-start', gap: 12 }]}>
                  <Icon name="bookmark" color={colors.accent} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
                      {b.label} · {b.createdAt}
                    </AppText>
                    <AppText style={{ fontFamily: fonts.serif, fontSize: 15, lineHeight: 22 }} numberOfLines={3}>
                      {b.excerpt}
                    </AppText>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove bookmark" onPress={() => dispatch({ type: 'removeBookmark', id: b.id })} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="close" size={18} color={colors.muted} />
                  </Pressable>
                </Pressable>
              )))}

        {tab === 'highlights' &&
          (highlights.length === 0
            ? empty('No highlights yet', 'Press and hold a word while reading, then choose Highlight or Note.')
            : highlights.map((h) => (
                <Pressable key={h.id} accessibilityRole="button" accessibilityLabel={`Highlight: ${h.text}${h.note ? '. Note: ' + h.note : ''}`} onPress={() => jump(h.locationKey)} style={[card, { flexDirection: 'row', gap: 12 }]}>
                  <View style={{ width: 4, borderRadius: 2, backgroundColor: h.color }} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <AppText style={{ fontFamily: fonts.serif, fontSize: 16, lineHeight: 24 }}>{h.text}</AppText>
                    {h.note ? (
                      <AppText variant="caption" color="muted">
                        Note: {h.note}
                      </AppText>
                    ) : null}
                    {editing?.id === h.id ? (
                      <View style={{ gap: 8 }}>
                        <TextInput accessibilityLabel="Note" value={editing.text} onChangeText={(text) => setEditing({ id: h.id, text })} multiline maxLength={4000} autoFocus placeholderTextColor={colors.muted} placeholder="Write a note" style={{ minHeight: 44, color: colors.text, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 10 }} />
                        <View style={{ flexDirection: 'row', gap: 16 }}>
                          <Pressable accessibilityRole="button" onPress={() => { dispatch({ type: 'editNote', id: h.id, note: editing.text }); setEditing(null); }} style={{ minHeight: 44, justifyContent: 'center' }}>
                            <AppText variant="label">Save note</AppText>
                          </Pressable>
                          <Pressable accessibilityRole="button" onPress={() => setEditing(null)} style={{ minHeight: 44, justifyContent: 'center' }}>
                            <AppText variant="label" color="muted">Cancel</AppText>
                          </Pressable>
                        </View>
                      </View>
                    ) : (
                      <Pressable accessibilityRole="button" accessibilityLabel={h.note ? 'Edit note' : 'Add note'} onPress={() => setEditing({ id: h.id, text: h.note ?? '' })} style={{ minHeight: 44, justifyContent: 'center' }}>
                        <AppText variant="label">{h.note ? 'Edit note' : 'Add note'}</AppText>
                      </Pressable>
                    )}
                    <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
                      {h.label} · {h.createdAt}
                    </AppText>
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove highlight" onPress={() => dispatch({ type: 'removeHighlight', id: h.id })} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="close" size={18} color={colors.muted} />
                  </Pressable>
                </Pressable>
              )))}

        {tab === 'words' &&
          (words.length === 0 ? (
            empty('No saved words yet', 'Tap a word while reading and choose Save to flashcards.')
          ) : (
            <>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <AppText variant="caption" color="muted">
                  {words.length} saved {words.length === 1 ? 'word' : 'words'}
                </AppText>
                <Pressable accessibilityRole="button" accessibilityLabel="Practise" onPress={() => navigation.navigate('Review')} style={{ height: 36, paddingHorizontal: 16, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                  <AppText variant="label" color="onPrimary" style={{ fontSize: 13 }}>
                    Practise
                  </AppText>
                </Pressable>
              </View>
              <View style={{ borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                {words.map((c, i) => (
                  <View key={c.id} style={{ padding: 14, gap: 4, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.border }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <AppText variant="subtitle">{c.word}</AppText>
                      <AppText color="primaryText" style={{ fontFamily: fonts.tamil, fontSize: 16, lineHeight: 26 }}>
                        {c.translation}
                      </AppText>
                    </View>
                    {c.book ? (
                      <AppText variant="caption" color="muted" style={{ fontSize: 12 }}>
                        {c.book}
                      </AppText>
                    ) : null}
                  </View>
                ))}
              </View>
            </>
          ))}
      </ScrollView>
    </SafeAreaView>
  );
}
