import React, { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import { Book } from '../data/sampleBooks';
import { AppText } from './AppText';
import { BookCover } from './BookCover';
import { Button } from './Button';
import { Icon, IconName } from './Icon';
import { SheetModal } from './SheetModal';
import { fonts, useTheme } from '../theme';

type RowProps = { icon: IconName; label: string; onPress: () => void; danger?: boolean; subtitle?: string };

function SheetRow({ icon, label, onPress, danger, subtitle }: RowProps) {
  const { colors } = useTheme();
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Icon name={icon} color={color} />
      <View style={{ flex: 1 }}>
        <AppText style={{ fontFamily: fonts.sansMedium, color }}>{label}</AppText>
        {subtitle ? (
          <AppText variant="caption" color="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

export function AddBookSheet({ visible, onClose, onImport, onScan, onBrowse }: { visible: boolean; onClose: () => void; onImport: () => void; onScan: () => void; onBrowse?: () => void }) {
  const { colors } = useTheme();
  const option = (icon: IconName, title: string, desc: string, onPress: () => void) => (
    <Pressable
      key={title}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${desc}`}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 14, backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border }}
    >
      <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tint, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} color={colors.primaryText} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label">{title}</AppText>
        <AppText variant="caption" color="muted">
          {desc}
        </AppText>
      </View>
    </Pressable>
  );
  return (
    <SheetModal visible={visible} onClose={onClose}>
      <AppText variant="heading" style={{ fontSize: 22 }} accessibilityRole="header">
        Add a book
      </AppText>
      {option('book', 'Import from phone', 'EPUB files on this device', onImport)}
      {onBrowse && option('book', 'Find books in folders', 'Add many files at once, including ZIP, TXT and Word', onBrowse)}
      {option('scan', 'Scan a printed page', 'Use the camera, then tap words to translate', onScan)}
      <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <AppText color="muted" style={{ fontFamily: fonts.sansMedium }}>
          Cancel
        </AppText>
      </Pressable>
    </SheetModal>
  );
}

type OptionsProps = {
  book: Book | null;
  onClose: () => void;
  onMarkFinished: (b: Book) => void;
  onRemove: (b: Book) => void;
  onShelves: (b: Book) => void;
};

export function BookOptionsSheet({ book, onClose, onMarkFinished, onRemove, onShelves }: OptionsProps) {
  const { colors } = useTheme();
  const [view, setView] = useState<'menu' | 'details' | 'confirm'>('menu');
  const close = () => {
    setView('menu');
    onClose();
  };
  if (!book) return <SheetModal visible={false} onClose={close}>{null}</SheetModal>;

  return (
    <SheetModal visible onClose={close}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingBottom: 8 }}>
        <BookCover title={book.title} color={book.coverColor} coverUri={book.coverUri} width={48} height={68} />
        <View style={{ flex: 1, gap: 4 }}>
          <AppText variant="heading" numberOfLines={2} style={{ fontSize: 18 }}>
            {book.title}
          </AppText>
          <AppText variant="caption" color="muted">
            {book.author} · {Math.round(book.progress * 100)}% read
          </AppText>
        </View>
      </View>

      {view === 'menu' && (
        <>
          <SheetRow icon="info" label="Book details" onPress={() => setView('details')} />
          <SheetRow icon="shelf" label="Shelves" onPress={() => onShelves(book)} />
          <SheetRow icon="check" label="Mark as finished" onPress={() => { onMarkFinished(book); close(); }} />
          <SheetRow
            icon="share"
            label="Share"
            onPress={() => {
              Share.share({ message: `${book.title} by ${book.author}` }).catch(() => {});
              close();
            }}
          />
          <SheetRow icon="trash" label="Remove from library" danger onPress={() => setView('confirm')} />
        </>
      )}

      {view === 'details' && (
        <View style={{ gap: 8 }}>
          <AppText color="muted">Title: {book.title}</AppText>
          <AppText color="muted">Author: {book.author}</AppText>
          <AppText color="muted">Progress: {Math.round(book.progress * 100)}%</AppText>
          {book.lastReadAt ? <AppText color="muted">Last read: {book.lastReadAt}</AppText> : null}
          <Button label="Back" variant="secondary" onPress={() => setView('menu')} style={{ marginTop: 8 }} />
        </View>
      )}

      {view === 'confirm' && (
        <View style={{ gap: 12 }}>
          <AppText>Remove this book from your library? Your saved words from it stay in your flashcards.</AppText>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button label="Cancel" variant="secondary" onPress={() => setView('menu')} style={{ flex: 1 }} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove"
              onPress={() => { onRemove(book); close(); }}
              style={{ flex: 1, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.danger }}
            >
              <AppText variant="label" style={{ color: '#FFFFFF' }}>
                Remove
              </AppText>
            </Pressable>
          </View>
        </View>
      )}
    </SheetModal>
  );
}
