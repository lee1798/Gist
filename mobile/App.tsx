import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ImportProgress } from './src/components/ImportProgress';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { Lora_400Regular } from '@expo-google-fonts/lora/400Regular';
import { Lora_600SemiBold } from '@expo-google-fonts/lora/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { NotoSansTamil_400Regular } from '@expo-google-fonts/noto-sans-tamil/400Regular';
import { Merriweather_400Regular } from '@expo-google-fonts/merriweather/400Regular';
import { SourceSerif4_400Regular } from '@expo-google-fonts/source-serif-4/400Regular';
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AuthProvider, useAuth } from './src/auth/AuthProvider';
import { AddBookSheet, BookOptionsSheet } from './src/components/BookSheets';
import { Icon, IconName } from './src/components/Icon';
import { Snackbar } from './src/components/Snackbar';
import * as DocumentPicker from 'expo-document-picker';
import { deleteBookFiles, fileDeps } from './src/library/fileStore';
import { ImportError, importEpub } from './src/library/importBook';
import { Book } from './src/data/sampleBooks';
import { useRepo } from './src/db/RepoContext';
import { ServerWakingBanner } from './src/components/ServerWakingBanner';
import { PersistedProviders } from './src/db/PersistedProviders';
import { useFlashcards } from './src/flashcards/FlashcardsProvider';
import { todayISO } from './src/flashcards/scheduler';
import { useLibrary } from './src/library/LibraryProvider';
import { RootStackParamList, TabName } from './src/navigation/types';
import { AccountScreen } from './src/screens/AccountScreen';
import { CreateAccountScreen, ForgotPasswordScreen, SignInScreen } from './src/screens/AuthFormScreens';
import { ContentsScreen } from './src/screens/ContentsScreen';
import { FlashcardsScreen } from './src/screens/FlashcardsScreen';
import { FontPickerScreen } from './src/screens/FontPickerScreen';
import { LibraryScreen } from './src/screens/LibraryScreen';
import { LibrarySearchScreen } from './src/screens/LibrarySearchScreen';
import { NotesScreen } from './src/screens/NotesScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';
import { ReviewScreen } from './src/screens/ReviewScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { SearchInBookScreen } from './src/screens/SearchInBookScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { SyncProvider, SyncStatus, useSync } from './src/sync/SyncProvider';
import { AccountSwitchPrompt } from './src/components/AccountSwitchPrompt';
import { isMissingFile } from './src/library/missingFile';
import { ThemeProvider, useTheme } from './src/theme';

type Nav = NativeStackNavigationProp<RootStackParamList>;
// Keep our splash (book icon) on screen until the app has finished loading.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<RootStackParamList>();

const tabs: Record<TabName, IconName> = { Library: 'book', Cards: 'cards', Scan: 'scan', Account: 'user' };

function LibraryTab() {
  const { colors } = useTheme();
  const navigation = useNavigation<Nav>();
  const { books, dispatch } = useLibrary();
  const { status, dismissFailure, syncNow, forgetBook } = useSync();
  const [addOpen, setAddOpen] = useState(false);
  const [optionsFor, setOptionsFor] = useState<Book | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importStep, setImportStep] = useState(1);
  const importCancelled = useRef(false);

  // `expectId` is set when the file is being supplied for a book that came from another phone.
  const importBook = async (expectId?: string) => {
    setAddOpen(false);
    try {
      // '*/*' because some Android pickers grey out .epub files; the file name is checked after.
      const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (picked.canceled || !picked.assets?.[0]) return;
      importCancelled.current = false;
      setImportStep(1);
      setImporting(true);
      // Books without a file here do not count as already imported.
      const out = await importEpub(picked.assets[0], books.filter((b) => b.filePath), fileDeps, { expectId, onStep: setImportStep, isCancelled: () => importCancelled.current });
      if (out.status === 'added') {
        const reconnected = books.some((b) => b.id === out.book.id && isMissingFile(b));
        dispatch({ type: 'add', book: out.book });
        setNotice(reconnected ? `Ready to read “${out.book.title}”` : `Added “${out.book.title}”`);
      } else {
        setNotice('That book is already in your library.');
      }
    } catch (e) {
      const code = e instanceof ImportError ? e.code : null;
      setNotice(
        code === 'cancelled' ? 'Cancelled. Nothing was added.'
        : code === 'not-epub' ? 'Please choose an EPUB file.'
        : code === 'wrong-file' ? 'That is not the same file. Choose the same EPUB you imported on your other phone.'
        : 'Couldn’t open that file.',
      );
    }
    setImporting(false);
    setTimeout(() => setNotice(null), 3500);
  };

  const removeBook = (b: Book) => {
    dispatch({ type: 'remove', id: b.id });
    deleteBookFiles(b);
    forgetBook(b.id);
  };

  return (
    <View style={{ flex: 1 }}>
      <LibraryScreen
        books={books}
        banner={status === 'offline' ? 'You’re offline. Changes will sync when you reconnect.' : null}
        onOpenBook={(b) => (isMissingFile(b) ? importBook(b.id) : navigation.navigate('Reader', { bookId: b.id }))}
        onAddBook={() => setAddOpen(true)}
        onSearch={() => navigation.navigate('LibrarySearch')}
        onScan={() => navigation.navigate('Scan')}
        onBookLongPress={setOptionsFor}
      />
      {importing && (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.bg, opacity: 0.97, alignItems: 'center', justifyContent: 'center', zIndex: 20 }}>
          <ImportProgress step={importStep} onCancel={() => (importCancelled.current = true)} />
        </View>
      )}
      {notice && <Snackbar message={notice} bottom={96} />}
      {status === 'failed' && !notice && (
        <Snackbar
          message="Sync failed. Your words are safe on this phone."
          actionLabel="Retry"
          bottom={96}
          onAction={() => {
            dismissFailure();
            syncNow();
          }}
        />
      )}
      <AddBookSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onImport={() => importBook()}
        onScan={() => {
          setAddOpen(false);
          navigation.navigate('Scan');
        }}
      />
      <BookOptionsSheet
        book={optionsFor}
        onClose={() => setOptionsFor(null)}
        onMarkFinished={(b) => dispatch({ type: 'markFinished', id: b.id, today: todayISO() })}
        onRemove={removeBook}
      />
    </View>
  );
}

function CardsTab() {
  const navigation = useNavigation<Nav>();
  return <FlashcardsScreen onStartReview={() => navigation.navigate('Review')} onOpenLibrary={() => navigation.navigate('Tabs', { screen: 'Library' })} />;
}

function Tabs() {
  const { colors } = useTheme();
  const { due } = useFlashcards();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border, height: 64 + insets.bottom, paddingTop: 8, paddingBottom: 8 + insets.bottom },
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 11 },
        tabBarIcon: ({ color }) => <Icon name={tabs[route.name as TabName]} color={color} />,
      })}
    >
      <Tab.Screen name="Library" component={LibraryTab} />
      <Tab.Screen name="Cards" component={CardsTab} options={{ tabBarBadge: due.length > 0 ? due.length : undefined, tabBarBadgeStyle: { backgroundColor: colors.badge, color: '#FFFFFF' } }} />
      <Tab.Screen
        name="Scan"
        component={View}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault(); // the camera opens full screen instead of inside the tabs
            navigation.getParent()?.navigate('Scan');
          },
        })}
      />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
}

function Navigation() {
  const { colors, scheme } = useTheme();
  const { signedIn, ready } = useAuth();
  const repo = useRepo();
  const [guest, setGuest] = useState<boolean | null>(null);
  useEffect(() => {
    repo.loadGuest().then(setGuest, () => setGuest(false));
  }, [repo]);
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primaryText } };

  const appReady = ready && guest !== null;
  useEffect(() => {
    if (appReady) SplashScreen.hideAsync().catch(() => undefined);
  }, [appReady]);

  if (!appReady) return null; // checking a saved login (the splash stays on screen meanwhile)

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator initialRouteName={signedIn || guest ? 'Tabs' : 'Welcome'} screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="SignIn" component={SignInScreen} />
        <Stack.Screen name="CreateAccount" component={CreateAccountScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Reader" component={ReaderScreen} />
        <Stack.Screen name="Review" component={ReviewScreen} />
        <Stack.Screen name="Contents" component={ContentsScreen} />
        <Stack.Screen name="SearchInBook" component={SearchInBookScreen} />
        <Stack.Screen name="FontPicker" component={FontPickerScreen} />
        <Stack.Screen name="Notes" component={NotesScreen} />
        <Stack.Screen name="LibrarySearch" component={LibrarySearchScreen} />
        <Stack.Screen name="Scan" component={ScanScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App({ initialSyncStatus }: { initialSyncStatus?: SyncStatus }) {
  const [loaded] = useFonts({
    Lora_400Regular,
    Lora_600SemiBold,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    NotoSansTamil_400Regular,
    Merriweather_400Regular,
    SourceSerif4_400Regular,
    AtkinsonHyperlegible_400Regular,
  });
  if (!loaded) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <PersistedProviders>
            <SyncProvider initial={initialSyncStatus}>
              <Navigation />
              <AccountSwitchPrompt />
              <ServerWakingBanner />
            </SyncProvider>
          </PersistedProviders>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
