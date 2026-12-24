import { batteryText, formatClock, msUntilNextMinute, statusLineText } from './statusLine';

const at = (h: number, m: number, s = 0, ms = 0) => new Date(2026, 11, 18, h, m, s, ms);

describe('formatClock', () => {
  it('writes the time the way the language does', () => {
    expect(formatClock(at(21, 5), 'en-GB')).toBe('21:05');
    expect(formatClock(at(21, 5), 'en-US')).toMatch(/^9:05\s?PM$/);
    expect(formatClock(at(0, 7), 'en-GB')).toBe('00:07');
  });
});

describe('batteryText', () => {
  it('shows a rounded percentage', () => {
    expect(batteryText({ level: 0.8, charging: false })).toBe('80%');
    expect(batteryText({ level: 0.456, charging: false })).toBe('46%');
    expect(batteryText({ level: 0, charging: false })).toBe('0%');
    expect(batteryText({ level: 1, charging: false })).toBe('100%');
  });
  it('says when it is charging', () => expect(batteryText({ level: 0.5, charging: true })).toBe('50% charging'));
  it('says nothing when the phone does not report a level', () => {
    expect(batteryText({ level: -1, charging: false })).toBe('');
    expect(batteryText({ level: Number.NaN, charging: false })).toBe('');
    expect(batteryText({ level: 2, charging: false })).toBe('');
  });
});

describe('statusLineText', () => {
  it('joins the clock and battery', () => expect(statusLineText(at(21, 5), { level: 0.8, charging: false }, 'en-GB')).toBe('21:05 · 80%'));
  it('is just the clock when the battery is unknown', () => expect(statusLineText(at(21, 5), { level: -1, charging: false }, 'en-GB')).toBe('21:05'));
});

describe('msUntilNextMinute', () => {
  it('counts to the next minute change', () => {
    expect(msUntilNextMinute(at(10, 0, 0, 0))).toBe(60_000);
    expect(msUntilNextMinute(at(10, 0, 45, 500))).toBe(14_500);
  });
  it('never returns less than a second, so a timer cannot spin', () => expect(msUntilNextMinute(at(10, 0, 59, 900))).toBe(1000));
});
