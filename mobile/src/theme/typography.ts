import { TextStyle } from 'react-native';

export const fonts = {
  serif: 'Lora_400Regular',
  serifBold: 'Lora_600SemiBold',
  sans: 'Inter_400Regular',
  sansMedium: 'Inter_500Medium',
  sansBold: 'Inter_600SemiBold',
  tamil: 'NotoSansTamil_400Regular',
} as const;

export type TextVariant = 'title' | 'heading' | 'subtitle' | 'body' | 'caption' | 'label' | 'overline';

export const textStyles: Record<TextVariant, TextStyle> = {
  title: { fontFamily: fonts.serifBold, fontSize: 28 },
  heading: { fontFamily: fonts.serifBold, fontSize: 20 },
  subtitle: { fontFamily: fonts.serif, fontSize: 16 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.sans, fontSize: 13 },
  label: { fontFamily: fonts.sansBold, fontSize: 15 },
  overline: { fontFamily: fonts.sansBold, fontSize: 11, letterSpacing: 0.9 },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = { sm: 6, md: 12, lg: 16, xl: 24, pill: 999 } as const;
