import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { StatusLine } from './StatusLine';
import { ThemeProvider } from '../theme';

let mockLevel = 0.8;
let mockState = 1;
jest.mock('expo-battery', () => ({ useBatteryLevel: () => mockLevel, useBatteryState: () => mockState, BatteryState: { UNKNOWN: 0, UNPLUGGED: 1, CHARGING: 2, FULL: 3 } }));

const show = async () => render(<ThemeProvider><StatusLine color="#000" bottom={4} /></ThemeProvider>);
const hidden = { includeHiddenElements: true }; // the line hides itself from screen readers on purpose
const text = () => screen.getByText(/\d/, hidden).props.children as string;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 18, 21, 5, 30));
  mockLevel = 0.8;
  mockState = 1;
});
afterEach(() => jest.useRealTimers());

it('shows the time and the battery level', async () => {
  await show();
  expect(text()).toMatch(/9:05|21:05/);
  expect(text()).toContain('80%');
});

it('says when the phone is charging', async () => {
  mockState = 2;
  await show();
  expect(text()).toContain('80% charging');
});

it('does not say charging when full', async () => {
  mockState = 3;
  mockLevel = 1;
  await show();
  expect(text()).toContain('100%');
  expect(text()).not.toContain('charging');
});

it('leaves out the battery when the phone does not report it', async () => {
  mockLevel = -1;
  await show();
  expect(text()).not.toContain('%');
});

it('moves to the next minute when it arrives, not before', async () => {
  await show();
  const before = text();
  await act(async () => { jest.advanceTimersByTime(29_000); });
  expect(text()).toBe(before);
  await act(async () => { jest.advanceTimersByTime(2_000); });
  expect(text()).toMatch(/9:06|21:06/);
});

it('is hidden from screen readers and ignores touches, so it never gets in the way of reading', async () => {
  await show();
  const wrapper = screen.getByText(/\d/, hidden).parent!;
  expect(wrapper.props.pointerEvents).toBe('none');
  expect(wrapper.props.accessibilityElementsHidden).toBe(true);
  expect(wrapper.props.importantForAccessibility).toBe('no-hide-descendants');
});

it('clears its own minute timer when it goes away', async () => {
  const set = jest.spyOn(global, 'setTimeout');
  const clear = jest.spyOn(global, 'clearTimeout');
  const view = await show();
  // the clock was set to 21:05:30, so the line waits 30 s for the next minute
  const ours = set.mock.calls.map((c, i) => ({ delay: c[1], id: set.mock.results[i].value })).filter((t) => t.delay === 30_000);
  expect(ours.length).toBeGreaterThan(0);
  await view.unmount();
  for (const t of ours) expect(clear).toHaveBeenCalledWith(t.id);
  set.mockRestore();
  clear.mockRestore();
});
