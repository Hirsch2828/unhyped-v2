// Highlights, like a video thumbnail: the important numbers in a story stand out.
// Only three looks: a yellow marker (key numbers), green (going up), red (going down).
// Used only on stories rated 6+ so the feed stays calm.
const NUM = /(?:[$€£₪]\s?\d(?:[\d,]*\d)?(?:\.\d+)?\s?(?:trillion|billion|million|bn|tn|[TBMK]\b)?|\b\d(?:[\d,]*\d)?(?:\.\d+)?\s?(?:%|percent\b|trillion\b|billion\b|million\b|x\b|times\b|bps\b))/gi;
const UP = /\b(up|rose|rises?|rising|gain(?:s|ed)?|jump(?:s|ed)?|surg(?:e|es|ed)|climb(?:s|ed)?|soar(?:s|ed)?|higher|increase[sd]?|grew|growth|beat|record)\b[^.;]{0,24}$/i;
const DOWN = /\b(down|fell|falls?|drop(?:s|ped)?|slid|slump(?:s|ed)?|plunge[sd]?|lower|declin(?:e|es|ed)|cut(?:s)?|loss(?:es)?|miss(?:ed)?|dilution|shortfall|decrease[sd]?|warn(?:s|ed)?)\b[^.;]{0,24}$/i;

const ANY = (re) => new RegExp(re.source.replace('[^.;]{0,24}$', ''), 'i');
const UPW = ANY(UP), DOWNW = ANY(DOWN);

export const strong = (importance) => (importance || 0) >= 6;

// text -> fragment with <mark> on numbers; tone from the words just before the number
export function hl(text) {
  const frag = document.createDocumentFragment();
  const t = String(text || '');
  let last = 0, m;
  NUM.lastIndex = 0;
  while ((m = NUM.exec(t))) {
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    const tone = /[−-]\s?$/.test(before) || DOWN.test(before) ? 'down' : /\+\s?$/.test(before) || UP.test(before) ? 'up' : 'key';
    frag.append(t.slice(last, m.index));
    const mark = document.createElement('mark');
    mark.className = `hl hl-${tone}`;
    mark.textContent = m[0].trim();
    frag.append(mark);
    last = m.index + m[0].trimEnd().length;
    NUM.lastIndex = last;
  }
  frag.append(t.slice(last));
  return frag;
}

// tone of a stand-alone number like "+479%" or "-3.1%" or "$1.2B"
export function tone(value, what = '') {
  const v = String(value);
  if (/^\s*[−-]/.test(v) || DOWNW.test(what)) return 'down';
  if (/^\s*\+/.test(v) || UPW.test(what)) return 'up';
  return 'key';
}

// fill an element with highlighted text (or plain text for calmer stories)
export function fill(el, text, on) {
  if (on) el.replaceChildren(hl(text)); else el.textContent = text;
  return el;
}
