import { addReading, ReadingDay } from '../interactors/stats/summary';

export type ReadingState = { days: ReadingDay[] };
export const emptyReading: ReadingState = { days: [] };

export type ReadingAction = { type: 'add'; day: string; seconds: number; pages: number } | { type: 'replace'; days: ReadingDay[] };

export function readingReducer(state: ReadingState, action: ReadingAction): ReadingState {
  switch (action.type) {
    case 'add': {
      const days = addReading(state.days, action.day, action.seconds, action.pages);
      return days === state.days ? state : { days };
    }
    case 'replace':
      return { days: action.days };
  }
}
