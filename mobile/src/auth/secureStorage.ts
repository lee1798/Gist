import * as SecureStore from 'expo-secure-store';
import { Session, SessionStorage } from './authCore';

const KEY = 'gist.session';

/** Keeps the login token in the phone's secure storage (Keystore on Android). */
export const secureSessionStorage: SessionStorage = {
  async load() {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return null;
    try {
      const s = JSON.parse(raw) as Session;
      return s.token && s.email ? s : null;
    } catch {
      return null;
    }
  },
  async save(s) {
    await SecureStore.setItemAsync(KEY, JSON.stringify(s));
  },
  async clear() {
    await SecureStore.deleteItemAsync(KEY);
  },
};
