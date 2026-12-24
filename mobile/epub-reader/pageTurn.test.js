const { turnPlan, STYLES } = require('./pageTurn');

test('none draws no animation', () => expect(turnPlan('none', false, 'next')).toEqual({ kind: 'none' }));

test('reduce motion always wins, whatever the style', () => {
  for (const s of STYLES) for (const d of ['next', 'prev']) expect(turnPlan(s, true, d)).toEqual({ kind: 'none' });
});

test('fade is the original soft fade, the same both ways', () => {
  expect(turnPlan('fade', false, 'next')).toEqual({ kind: 'fade', outMs: 70, inMs: 150, dimTo: 0.2 });
  expect(turnPlan('fade', false, 'prev')).toEqual(turnPlan('fade', false, 'next'));
});

test('slide moves the old page toward where the reader is heading', () => {
  expect(turnPlan('slide', false, 'next')).toMatchObject({ kind: 'slide', sign: -1, offsetPx: 36 });
  expect(turnPlan('slide', false, 'prev')).toMatchObject({ kind: 'slide', sign: 1, offsetPx: 36 });
});

test('slide is quick enough not to slow reading', () => {
  const p = turnPlan('slide', false, 'next');
  expect(p.outMs + p.inMs).toBeLessThanOrEqual(300);
});

test('an unknown or missing style is the original fade', () => {
  expect(turnPlan('wobble', false, 'next').kind).toBe('fade');
  expect(turnPlan(undefined, false, 'next').kind).toBe('fade');
});
