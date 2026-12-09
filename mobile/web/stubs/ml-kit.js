// Browser preview only: pretend ML Kit found a page of text (the real one runs on the phone).
const TextRecognition = {
  async recognize(uri) {
    await new Promise((r) => setTimeout(r, 700));
    if (String(uri).includes('blank')) return { text: '', blocks: [] };
    const blocks = [
      { text: 'The ferry left the harbour just after dawn, carrying letters, fruit and one very quiet passenger.' },
      { text: 'By noon the coast had thinned to a pale line, and nobody on deck spoke of home.' },
    ];
    return { text: blocks.map((b) => b.text).join('\n'), blocks };
  },
};
export default TextRecognition;
