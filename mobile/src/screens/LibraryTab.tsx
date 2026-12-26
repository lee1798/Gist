import React from 'react';
import { View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { AddBookSheet, BookOptionsSheet } from '../components/BookSheets';
import { BookShelvesSheet } from '../components/BookShelvesSheet';
import { ShelfSheet } from '../components/ShelfSheet';
import { ImportProgress } from '../components/ImportProgress';
import { Snackbar } from '../components/Snackbar';
import { SortSheet } from '../components/SortSheet';
import { RootStackParamList } from '../navigation/types';
import { useLibraryPresenter } from '../presenters/useLibraryPresenter';
import { useTheme } from '../theme';
import { LibraryScreen } from './LibraryScreen';

/** The Library tab: the book list plus the add, options, import-progress and message bars. This file only draws; the logic is in useLibraryPresenter. */
export function LibraryTab() {
  const { colors } = useTheme();
  const p = useLibraryPresenter(useNavigation<NativeStackNavigationProp<RootStackParamList>>());

  return (
    <View style={{ flex: 1 }}>
      <LibraryScreen books={p.books} total={p.total} view={p.view} counts={p.counts} onFilter={p.setFilter} onOpenSort={p.openSort} onOpenShelves={p.openShelfSheet} shelfName={p.shelfName} onResetView={p.resetView} banner={p.banner} onOpenBook={p.openBook} onAddBook={p.openAddSheet} onSearch={p.openSearch} onScan={p.openScan} onBookLongPress={p.showOptions} />
      {p.importing && (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.bg, opacity: 0.97, alignItems: 'center', justifyContent: 'center', zIndex: 20 }}>
          <ImportProgress step={p.importStep} onCancel={p.cancelImport} />
        </View>
      )}
      {p.notice && <Snackbar message={p.notice} bottom={96} />}
      {p.syncFailureShowing && <Snackbar message="Sync failed. Your words are safe on this phone." actionLabel="Retry" bottom={96} onAction={p.retrySync} />}
      <SortSheet visible={p.sortOpen} value={p.view.sort} onChange={p.chooseSort} onClose={p.closeSort} />
      <AddBookSheet visible={p.addOpen} onClose={p.closeAddSheet} onImport={p.importFromSheet} onBrowse={p.browseFromSheet} onScan={p.scanFromSheet} />
      <BookOptionsSheet book={p.optionsFor} onClose={p.closeOptions} onMarkFinished={p.markFinished} onRemove={p.removeBook} onShelves={p.shelvesFromOptions} />
      <ShelfSheet visible={p.shelfSheetOpen} shelves={p.shelfOptions} total={p.total} activeId={p.view.shelf} onChoose={p.chooseShelf} onManage={p.manageShelves} onClose={p.closeShelfSheet} />
      <BookShelvesSheet book={p.shelvesFor} choices={p.bookShelfChoices} onToggle={p.toggleBookShelf} onCreate={p.createShelfForBook} onClose={p.closeBookShelves} />
    </View>
  );
}
