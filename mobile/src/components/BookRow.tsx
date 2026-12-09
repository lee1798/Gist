import React from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText';
import { BookCover } from './BookCover';
import { ProgressBar } from './ProgressBar';
import { Book } from '../data/sampleBooks';
import { isMissingFile } from '../library/missingFile';

type Props = { book: Book; onPress: (book: Book) => void; onLongPress?: (book: Book) => void };

export function BookRow({ book, onPress, onLongPress }: Props) {
  const percent = Math.round(book.progress * 100);
  const missing = isMissingFile(book);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={missing ? `${book.title} by ${book.author}. The file is not on this phone. Press to import it.` : `${book.title} by ${book.author}, ${percent} percent read`}
      accessibilityHint="Press and hold for more options"
      onPress={() => onPress(book)}
      onLongPress={() => onLongPress?.(book)}
      style={({ pressed }) => ({ flexDirection: 'row', gap: 14, opacity: pressed ? 0.8 : 1 })}
    >
      <BookCover title={book.title} color={book.coverColor} coverUri={book.coverUri} width={56} height={80} />
      <View style={{ flex: 1, gap: 6, justifyContent: 'center' }}>
        <AppText variant="subtitle" numberOfLines={2}>
          {book.title}
        </AppText>
        <AppText variant="caption" color="muted">
          {missing ? 'Tap to import this file' : book.author}
        </AppText>
        <ProgressBar value={book.progress} height={5} />
      </View>
    </Pressable>
  );
}
