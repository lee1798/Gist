import { useCallback, useRef, useState } from 'react';
import { translateWord } from '../services/translate';
import { TranslationState } from './TranslationSheet';

/** Looks a word up and keeps track of the loading, result and error states. */
export function useWordTranslation() {
  const [state, setState] = useState<TranslationState>({ status: 'idle' });
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const requestId = useRef(0);
  const lastSentence = useRef<string | undefined>(undefined);

  const lookup = useCallback((word: string, sentence?: string) => {
    lastSentence.current = sentence;
    const id = ++requestId.current;
    setState({ status: 'loading', word });
    translateWord(word, sentence)
      .then((data) => {
        if (requestId.current === id) setState({ status: 'ok', data });
      })
      .catch((err: Error) => {
        if (requestId.current === id) setState({ status: 'error', word, reason: err.message === 'OFFLINE' ? 'offline' : err.message === 'LIMIT' ? 'limit' : err.message === 'FAILED' ? 'failed' : 'notfound' });
      });
  }, []);

  const open = useCallback(
    (word: string, key: string, sentence?: string) => {
      if (!word) return;
      setSelectedKey(key);
      lookup(word, sentence);
    },
    [lookup],
  );

  // A word in another script (for example Tamil): say so, and do not call the server.
  const showForeign = useCallback((word: string) => {
    requestId.current++;
    setState({ status: 'error', word, reason: 'foreign' });
  }, []);

  const close = useCallback(() => {
    requestId.current++;
    setState({ status: 'idle' });
    setSelectedKey(null);
  }, []);

  const retry = useCallback(() => {
    if (state.status === 'error') lookup(state.word, lastSentence.current);
  }, [state, lookup]);

  return { state, selectedKey, open, showForeign, close, retry, isOpen: state.status !== 'idle' };
}
