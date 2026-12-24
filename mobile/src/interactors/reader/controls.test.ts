import { backPressAction, orientationLockName, tapAction } from './controls';

describe('backPressAction', () => {
  const s = (o: object) => ({ hasSelection: false, overlayOpen: false, controlsVisible: false, ...o });
  it('ends a selection first, even with everything else open', () => {
    expect(backPressAction(s({ hasSelection: true, overlayOpen: true, controlsVisible: true }))).toBe('end-selection');
  });
  it('then closes sheets', () => expect(backPressAction(s({ overlayOpen: true, controlsVisible: true }))).toBe('close-overlays'));
  it('then hides the controls', () => expect(backPressAction(s({ controlsVisible: true }))).toBe('hide-controls'));
  it('then leaves the book', () => expect(backPressAction(s({}))).toBe('leave'));
});

describe('tapAction', () => {
  it('toggles the controls from the centre of a clear page', () => expect(tapAction('center', false)).toBe('toggle-controls'));
  it('closes sheets when one is open, even from the centre', () => expect(tapAction('center', true)).toBe('close-overlays'));
  it('closes sheets after a side tap (which already turned the page)', () => {
    expect(tapAction('left', false)).toBe('close-overlays');
    expect(tapAction('right', true)).toBe('close-overlays');
  });
});

describe('orientationLockName', () => {
  it.each([
    ['auto', 'DEFAULT'],
    ['portrait', 'PORTRAIT_UP'],
    ['landscape', 'LANDSCAPE'],
  ] as const)('%s -> %s', (setting, name) => expect(orientationLockName(setting)).toBe(name));
});
