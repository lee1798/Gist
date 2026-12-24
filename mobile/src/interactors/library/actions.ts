import type { Book } from '../../data/sampleBooks';
import { isMissingFile } from '../../library/missingFile';
import type { SyncStatus } from '../../sync/SyncProvider';

/** Tapping a book opens it, unless its file is missing here: then the person is asked for the file. */
export const openBookAction = (book: Book): 'choose-file' | 'open-reader' => (isMissingFile(book) ? 'choose-file' : 'open-reader');

export const OFFLINE_BANNER = 'You’re offline. Changes will sync when you reconnect.';
export const SYNC_FAILED_MESSAGE = 'Sync failed. Your words are safe on this phone.';

export const syncBanner = (status: SyncStatus): string | null => (status === 'offline' ? OFFLINE_BANNER : null);

/** The "Sync failed" bar waits while another message is showing, so two bars never stack. */
export const showSyncFailure = (status: SyncStatus, noticeShowing: boolean): boolean => status === 'failed' && !noticeShowing;
