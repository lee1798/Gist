import { createContext, useContext } from 'react';
import type { Repo } from './repo';

export const RepoContext = createContext<Repo | null>(null);
export function useRepo(): Repo {
  const repo = useContext(RepoContext);
  if (!repo) throw new Error('useRepo must be used inside PersistedProviders');
  return repo;
}
