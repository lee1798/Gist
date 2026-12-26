import React, { useEffect, useState } from 'react';
import { AddBooksScreen } from './src/features/add-books/AddBooksScreen';
import { View } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, useNavigation } from '@react-navigation/native';
import { createNativeStackNavigator, NativeStackNavigationProp } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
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
import { Icon, IconName } from './src/components/Icon';
import { useRepo } from './src/db/RepoContext';
import { ServerWakingBanner } from './src/components/ServerWakingBanner';
import { PersistedProviders } from './src/db/PersistedProviders';
import { useFlashcards } from './src/flashcards/FlashcardsProvider';
import { RootStackParamList, TabName } from './src/navigation/types';
import { AccountScreen } from './src/screens/AccountScreen';
import { CreateAccountScreen, ForgotPasswordScreen, SignInScreen } from './src/screens/AuthFormScreens';
import { ContentsScreen } from './src/screens/ContentsScreen';
import { FlashcardsScreen } from './src/screens/FlashcardsScreen';
import { FontPickerScreen } from './src/screens/FontPickerScreen';
import { LibraryTab } from './src/screens/LibraryTab';
import { LibrarySearchScreen } from './src/screens/LibrarySearchScreen';
import { NotesScreen } from './src/screens/NotesScreen';
import { ReaderScreen } from './src/screens/ReaderScreen';
import { ReviewScreen } from './src/screens/ReviewScreen';
import { BackupScreen } from './src/screens/BackupScreen';
import { QuotesScreen } from './src/screens/QuotesScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { ShelvesScreen } from './src/screens/ShelvesScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { SearchInBookScreen } from './src/screens/SearchInBookScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import { SyncProvider, SyncStatus } from './src/sync/SyncProvider';
import { AccountSwitchPrompt } from './src/components/AccountSwitchPrompt';
import { ThemeProvider, useTheme } from './src/theme';
import { initCrashReporting, wrapRoot } from './src/services/crashReporting';

// Crash reports (Sentry) start before anything renders. Off without a DSN and in development.
initCrashReporting();

type Nav = NativeStackNavigationProp<RootStackParamList>;
// Keep our splash (book icon) on screen until the app has finished loading.
SplashScreen.preventAutoHideAsync().catch(() => undefined);

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<RootStackParamList>();

const tabs: Record<TabName, IconName> = { Library: 'book', Cards: 'cards', Scan: 'scan', Account: 'user' };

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
        <Stack.Screen name="AddBooks" component={AddBooksScreen} />
        <Stack.Screen name="Reader" component={ReaderScreen} />
        <Stack.Screen name="Review" component={ReviewScreen} />
        <Stack.Screen name="Contents" component={ContentsScreen} />
        <Stack.Screen name="SearchInBook" component={SearchInBookScreen} />
        <Stack.Screen name="FontPicker" component={FontPickerScreen} />
        <Stack.Screen name="Notes" component={NotesScreen} />
        <Stack.Screen name="LibrarySearch" component={LibrarySearchScreen} />
        <Stack.Screen name="Scan" component={ScanScreen} />
        <Stack.Screen name="Backup" component={BackupScreen} />
        <Stack.Screen name="Quotes" component={QuotesScreen} />
        <Stack.Screen name="Stats" component={StatsScreen} />
        <Stack.Screen name="Shelves" component={ShelvesScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

function App({ initialSyncStatus }: { initialSyncStatus?: SyncStatus }) {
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

export default wrapRoot(App);
