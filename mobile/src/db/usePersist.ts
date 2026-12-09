import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/**
 * Saves `value` shortly after it changes (default 300 ms), and right away when the app goes to
 * the background or this component unmounts, so a quick change is not lost.
 * The first render is not saved: that value was just loaded.
 */
export function usePersist<T>(value: T, save: (v: T) => Promise<void>, delayMs = 300) {
  const latest = useRef(value);
  const dirty = useRef(false);
  const first = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveRef = useRef(save);
  saveRef.current = save;

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current) return;
    dirty.current = false;
    saveRef.current(latest.current).catch((e) => console.warn('Saving failed', e));
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    latest.current = value;
    dirty.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(flush, delayMs);
  }, [value, delayMs, flush]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);
}
