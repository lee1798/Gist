// Sample text so the Reader UI can be built before the EPUB engine is added.
export const sampleChapter: string[] = [
  'The lamps along the pier had gone out one by one, and the water lay flat and grey.',
  'Everything had already come to this, and he told himself there was no use in regret.',
  'So he folded the letter, kept his face still, and walked on.',
  'A boat waited at the end of the harbour, its lantern burning low in the morning light.',
  'By noon the coast had thinned to a pale line, and nobody on deck spoke of home.',
  'The only passenger who looked back was a child, and she waved at the quiet sea until dawn.',
];

export const sampleToc: { title: string; progress: number; paragraph: number }[] = [
  { title: 'Morning Ferry', progress: 0, paragraph: 0 },
  { title: 'A Letter from Galle', progress: 0.12, paragraph: 1 },
  { title: 'The Quiet Harbour', progress: 0.28, paragraph: 2 },
  { title: 'Rain on the Tea Estate', progress: 0.46, paragraph: 3 },
  { title: 'What Remains', progress: 0.71, paragraph: 4 },
  { title: 'The Last Boat', progress: 0.9, paragraph: 5 },
];
