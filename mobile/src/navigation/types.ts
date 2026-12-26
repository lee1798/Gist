export type TabName = 'Library' | 'Cards' | 'Scan' | 'Account';

export type RootStackParamList = {
  Welcome: undefined;
  SignIn: undefined;
  CreateAccount: undefined;
  ForgotPassword: undefined;
  Tabs: { screen?: TabName } | undefined;
  AddBooks: undefined;
  Reader: { bookId: string; jumpToParagraph?: number; chapter?: number; jumpToCfi?: string; jumpToHref?: string };
  Review: undefined;
  Contents: { bookId: string; current: number };
  SearchInBook: { bookId: string };
  FontPicker: undefined;
  Notes: { bookId: string };
  LibrarySearch: undefined;
  Scan: undefined;
  Backup: undefined;
  Quotes: undefined;
  Stats: undefined;
  Shelves: undefined;
};
