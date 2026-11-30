// English / Hebrew. The choice is saved in this browser; Hebrew flips the page to right-to-left.
const KEY = 'unhyped.lang';
let lang = 'en';
try { lang = localStorage.getItem(KEY) === 'he' ? 'he' : 'en'; } catch {}

export const LANG = lang;
export const HE = lang === 'he';
/** T('Saved', 'שמורים') -> the text in the current language */
export const T = (en, he) => (HE ? he : en);
/** pick({ en, he }) -> the current language, falling back to English */
export const pick = (o) => (o ? (HE && o.he ? o.he : o.en) : '');
export const topicName = (t) => (t ? (HE && t.name_he ? t.name_he : t.name_en) : '');

export function timeAgo(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 60) return HE ? `לפני ${Math.max(m, 1)} דק׳` : `${Math.max(m, 1)}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return HE ? `לפני ${h} שע׳` : `${h}h ago`;
  const d = Math.round(h / 24);
  return HE ? `לפני ${d} ימים` : `${d}d ago`;
}
export const LABELS = { official: T('OFFICIAL', 'רשמי'), report: T('REPORT', 'דיווח'), rumor: T('RUMOR', 'שמועה') };
export const stories = (n) => HE ? (n === 1 ? 'כתבה אחת' : `${n} כתבות`) : `${n} ${n === 1 ? 'story' : 'stories'}`;

export function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = HE ? 'rtl' : 'ltr';
}
applyLang();

export function langButton(cls = 'lang-btn') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = cls;
  b.textContent = HE ? 'EN' : 'עב';
  b.setAttribute('aria-label', HE ? 'Switch to English' : 'עברו לעברית');
  b.addEventListener('click', () => {
    try { localStorage.setItem(KEY, HE ? 'en' : 'he'); } catch {}
    const go = () => location.reload();
    if (document.startViewTransition) document.startViewTransition(go); else go();
  });
  return b;
}
