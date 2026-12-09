import { useSyncExternalStore } from 'react';

// How many requests are taking long. Above zero, the app says the server may be waking up.
let count = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function setSlow(slow: boolean) {
  count = Math.max(0, count + (slow ? 1 : -1));
  emit();
}

export function useServerWaking(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => count > 0,
  );
}
