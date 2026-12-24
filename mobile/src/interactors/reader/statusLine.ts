export type BatteryInfo = {
  /** 0 to 1, or -1 when the phone does not say. */
  level: number;
  charging: boolean;
};

/** The time as the phone's language writes it, for example "21:05" or "9:05 PM". A 24-hour clock keeps its leading zero ("00:07"). */
export function formatClock(date: Date, locale?: string): string {
  const base: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
  try {
    const hour12 = new Intl.DateTimeFormat(locale, base).resolvedOptions().hour12;
    return date.toLocaleTimeString(locale, hour12 ? base : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  } catch {
    return date.toLocaleTimeString(locale, base); // a phone without full language support still gets a time
  }
}

/** "80%", "80% charging", or nothing when the level is not known. */
export function batteryText(b: BatteryInfo): string {
  if (!(b.level >= 0 && b.level <= 1)) return '';
  const pct = `${Math.round(b.level * 100)}%`;
  return b.charging ? `${pct} charging` : pct;
}

/** The small line shown while reading, for example "21:05 · 80%". */
export const statusLineText = (date: Date, b: BatteryInfo, locale?: string): string => [formatClock(date, locale), batteryText(b)].filter(Boolean).join(' · ');

/** How long until the clock shows a new minute, so it can update then instead of polling. At least 1 s, so it never spins. */
export function msUntilNextMinute(now: Date): number {
  return Math.max(1000, 60_000 - (now.getSeconds() * 1000 + now.getMilliseconds()));
}
