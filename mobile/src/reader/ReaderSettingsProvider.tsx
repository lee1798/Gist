import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { defaultSettings, ReaderSettings } from './readerSettings';

type Value = { settings: ReaderSettings; patch: (p: Partial<ReaderSettings>) => void };
const Ctx = createContext<Value | null>(null);

export function ReaderSettingsProvider({ children, initial = defaultSettings }: { children: React.ReactNode; initial?: ReaderSettings }) {
  const [settings, setSettings] = useState<ReaderSettings>(initial);
  const patch = useCallback((p: Partial<ReaderSettings>) => setSettings((s) => ({ ...s, ...p })), []);
  const value = useMemo(() => ({ settings, patch }), [settings, patch]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useReaderSettings(): Value {
  const v = useContext(Ctx);
  if (!v) throw new Error('useReaderSettings must be used inside ReaderSettingsProvider');
  return v;
}
