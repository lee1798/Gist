export type FontId = 'lora' | 'merriweather' | 'sourceserif' | 'inter' | 'atkinson';

export type FontOption = {
  id: FontId;
  label: string;
  family: string; // name loaded with Expo fonts
  css: string; // stack used inside the EPUB WebView
};

export const fontOptions: FontOption[] = [
  { id: 'lora', label: 'Lora', family: 'Lora_400Regular', css: "Lora, Georgia, 'Times New Roman', serif" },
  { id: 'merriweather', label: 'Merriweather', family: 'Merriweather_400Regular', css: "Merriweather, Georgia, serif" },
  { id: 'sourceserif', label: 'Source Serif 4', family: 'SourceSerif4_400Regular', css: "'Source Serif 4', Georgia, serif" },
  { id: 'inter', label: 'Inter', family: 'Inter_400Regular', css: "Inter, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  { id: 'atkinson', label: 'Atkinson Hyperlegible', family: 'AtkinsonHyperlegible_400Regular', css: "'Atkinson Hyperlegible', system-ui, sans-serif" },
];

export const fontById = (id: FontId): FontOption => fontOptions.find((f) => f.id === id) ?? fontOptions[0];
