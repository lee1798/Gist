export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  text: string;
  muted: string;
  primary: string; // fills: buttons, progress, FAB
  primaryText: string; // text and icons in the primary colour
  onPrimary: string; // text/icons placed on a primary fill
  border: string;
  hair: string;
  tint: string;
  accent: string;
  highlight: string;
  danger: string;
  badge: string;
  snack: string;
  rating: Record<'again' | 'hard' | 'good' | 'easy', { bg: string; fg: string }>;
};

export const light: Palette = {
  bg: '#FAF5F8',
  surface: '#FFFFFF',
  surface2: '#F7F0F4',
  text: '#2A1630',
  muted: '#5A4560',
  primary: '#7A2E8E',
  primaryText: '#7A2E8E',
  onPrimary: '#FFFFFF',
  border: '#EBDDE6',
  hair: '#D6C2D0',
  tint: '#F3E6F7',
  accent: '#E8588A',
  highlight: '#F9B4CC',
  danger: '#B3261E',
  badge: '#C2185B',
  snack: '#2A1630',
  rating: {
    again: { bg: '#FDE4EC', fg: '#8F1F47' },
    hard: { bg: '#FFF1DB', fg: '#7A4A0B' },
    good: { bg: '#E3F0EB', fg: '#1F4A3E' },
    easy: { bg: '#EDE3F5', fg: '#4B1F63' },
  },
};

export const dark: Palette = {
  bg: '#170D1C',
  surface: '#241430',
  surface2: '#2F1D3D',
  text: '#F5E9FA',
  muted: '#C9B3D3',
  primary: '#B65CD0',
  primaryText: '#E0A8F0',
  onPrimary: '#170D1C',
  border: '#33203F',
  hair: '#4A3358',
  tint: '#2F1D3D',
  accent: '#E8588A',
  highlight: '#F9B4CC',
  danger: '#FF8A80',
  badge: '#C2185B',
  snack: '#3A2748',
  rating: {
    again: { bg: '#4A1A2E', fg: '#FFB3CC' },
    hard: { bg: '#4A3417', fg: '#FFD59A' },
    good: { bg: '#17382E', fg: '#A8E0CC' },
    easy: { bg: '#2F1D3D', fg: '#E0C3F0' },
  },
};
