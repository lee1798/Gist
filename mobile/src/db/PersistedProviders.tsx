import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { AnnotationsProvider, useAnnotations } from '../annotations/AnnotationsProvider';
import { FlashcardsProvider, useFlashcards } from '../flashcards/FlashcardsProvider';
import { LibraryProvider, useLibrary } from '../library/LibraryProvider';
import { ReaderSettingsProvider, useReaderSettings } from '../reader/ReaderSettingsProvider';
import { RepoContext } from './RepoContext';
import { openDb } from './openDb';
import { LoadedData, Repo, createRepo } from './repo';
import { usePersist } from './usePersist';

/** Sits inside all four providers and writes each one's data to SQLite when it changes. */
function SaveEffects({ repo }: { repo: Repo }) {
  const { books } = useLibrary();
  const { state: flash } = useFlashcards();
  const { state: annotations } = useAnnotations();
  const { settings } = useReaderSettings();
  usePersist(books, repo.saveBooks);
  usePersist(flash, repo.saveFlash);
  usePersist(annotations, repo.saveAnnotations);
  usePersist(settings, repo.saveReaderSettings);
  return null;
}

/**
 * Opens the database, loads everything, then renders the providers with that data.
 * Replaces the demo data: a fresh install starts empty.
 */
export function PersistedProviders({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<{ repo: Repo; data: LoadedData } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    (async () => {
      const db = await openDb();
      const repo = createRepo(db);
      const data = await repo.loadAll();
      if (!cancelled) setReady({ repo, data });
    })().catch((e) => {
      if (!cancelled) setError(e instanceof Error ? e.message : String(e));
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (error) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={{ fontSize: 16, textAlign: 'center', marginBottom: 12 }}>Couldn’t open your saved data.</Text>
        <Text style={{ fontSize: 12, textAlign: 'center', marginBottom: 16, opacity: 0.6 }}>{error}</Text>
        <Pressable onPress={() => setAttempt((n) => n + 1)} accessibilityRole="button">
          <Text style={{ fontSize: 16, fontWeight: '600' }}>Try again</Text>
        </Pressable>
      </View>
    );
  }
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }

  const { repo, data } = ready;
  return (
    <RepoContext.Provider value={repo}>
    <LibraryProvider initial={data.books}>
      <AnnotationsProvider initial={data.annotations}>
        <ReaderSettingsProvider initial={data.readerSettings}>
          <FlashcardsProvider initial={data.flash}>
            <SaveEffects repo={repo} />
            {children}
          </FlashcardsProvider>
        </ReaderSettingsProvider>
      </AnnotationsProvider>
    </LibraryProvider>
    </RepoContext.Provider>
  );
}
