import { emptyAnnotations } from '../annotations/reducer';
import { defaultSettings } from '../reader/readerSettings';
import { needsAccountChoice } from './accountSwitch';
import { AppData } from './records';

const none: AppData = { books: [], flash: { cards: [], reviewDates: [] }, annotations: emptyAnnotations, settings: defaultSettings };
const withBook: AppData = { ...none, books: [{ id: 'bk-1', title: 'T', author: 'A', progress: 0, coverColor: '#000' }] };
const withCard: AppData = { ...none, flash: { cards: [{ id: 'c', word: 'w', translation: 't', meaning: 'm', easeFactor: 2.5, intervalDays: 0, repetitions: 0, dueDate: 'd', createdAt: 'd', updatedAt: 'd' }], reviewDates: [] } };

describe('needsAccountChoice', () => {
  it('asks when another account has data on this phone', () => {
    expect(needsAccountChoice('a@x.com', 'b@x.com', withBook)).toBe(true);
    expect(needsAccountChoice('a@x.com', 'b@x.com', withCard)).toBe(true);
  });
  it('does not ask for the same account, in any letter case', () => {
    expect(needsAccountChoice('a@x.com', 'A@X.com', withBook)).toBe(false);
  });
  it('does not ask when there is no data to protect', () => {
    expect(needsAccountChoice('a@x.com', 'b@x.com', none)).toBe(false);
  });
  it('does not ask for guest data (no owner yet)', () => {
    expect(needsAccountChoice(null, 'b@x.com', withBook)).toBe(false);
  });
});
