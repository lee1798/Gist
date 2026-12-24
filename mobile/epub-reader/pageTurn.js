// How a page turn is drawn. Pure, so it is tested without a browser: the reader page only applies the plan.
// Used by reader.src.js (bundled into the reader page) and by pageTurn.test.js.

const STYLES = ['slide', 'reveal', 'fade', 'none'];

/**
 * @param {string} style 'slide' | 'fade' | 'none' (anything else counts as 'fade', the original look)
 * @param {boolean} reduceMotion the phone's "reduce animations" setting always wins
 * @param {'next'|'prev'} dir
 */
function turnPlan(style, reduceMotion, dir) {
  const s = STYLES.includes(style) ? style : 'fade';
  if (reduceMotion || s === 'none') return { kind: 'none' };
  if (s === 'fade') return { kind: 'fade', outMs: 70, inMs: 150, dimTo: 0.2 };
  // reveal: the current page slides off and the next one is already underneath
  if (s === 'reveal') return { kind: 'reveal' };
  // slide: the old page moves off toward the side the reader is heading, and the new one arrives from the other side
  const sign = dir === 'next' ? -1 : 1;
  return { kind: 'slide', outMs: 90, inMs: 170, offsetPx: 36, sign, dimTo: 0.2 };
}

module.exports = { turnPlan, STYLES };
