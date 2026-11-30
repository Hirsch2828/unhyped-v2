// Touch gestures for the feed: swipe a card right = save, left = mark read; pull down = refresh.
import { toggleSave, isSaved, markRead, tick } from './library.js';
import { T, HE } from './i18n.js';

const TRIGGER = 84;

export function swipeCards(root, { onToast } = {}) {
  let cur = null;
  root.addEventListener('touchstart', e => {
    const card = e.target.closest('.story-card');
    if (!card || !card._story) return;
    cur = { card, x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lock: null };
  }, { passive: true });

  root.addEventListener('touchmove', e => {
    if (!cur) return;
    const dx = e.touches[0].clientX - cur.x, dy = e.touches[0].clientY - cur.y;
    if (!cur.lock) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      cur.lock = Math.abs(dx) > Math.abs(dy) * 1.3 ? 'x' : 'y';
      if (cur.lock === 'x') { cur.card.classList.add('swiping'); ensureUnder(cur.card); }
    }
    if (cur.lock !== 'x') return;
    e.preventDefault();
    cur.dx = dx;
    const r = Math.abs(dx) > TRIGGER ? TRIGGER + (Math.abs(dx) - TRIGGER) * 0.3 : Math.abs(dx);
    cur.card.style.transform = `translateX(${Math.sign(dx) * r}px)`;
    const under = cur.card._under;
    under.dataset.side = dx > 0 ? 'save' : 'read';
    const armed = Math.abs(dx) > TRIGGER;
    if (armed !== under.classList.contains('armed')) { under.classList.toggle('armed', armed); if (armed) tick(10); }
  }, { passive: false });

  root.addEventListener('touchend', () => {
    if (!cur) return;
    const { card, dx, lock } = cur;
    cur = null;
    if (lock !== 'x') return;
    card._swiped = true;
    setTimeout(() => { card._swiped = false; }, 350);
    card.classList.remove('swiping');
    card.style.transform = '';
    const under = card._under;
    setTimeout(() => under && under.classList.remove('armed'), 250);
    if (Math.abs(dx) <= TRIGGER) return;
    const s = card._story;
    if (dx > 0) {
      const right = HE ? dx < 0 : dx > 0; void right;
      const on = toggleSave({ ...s, slug: s.slug || card.dataset.slug });
      card.classList.toggle('saved', on);
      onToast && onToast(on ? T('Saved', 'נשמר') : T('Removed from Saved', 'הוסר מהשמורים'));
    } else {
      markRead(s.id);
      card.classList.add('read');
      onToast && onToast(T('Marked as read', 'סומן כנקרא'));
    }
  });

  // a swipe should never also open the story
  root.addEventListener('click', e => {
    const card = e.target.closest('.story-card');
    if (card && card._swiped) { e.preventDefault(); e.stopPropagation(); }
  }, true);
}

function ensureUnder(card) {
  if (card._under) return;
  const u = document.createElement('div');
  u.className = 'swipe-under';
  u.innerHTML = '<span class="su-save"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v16l-6-4-6 4z"/></svg>' + T('Save', 'שמירה') + '</span>' +
    '<span class="su-read">' + T('Read', 'נקרא') + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>';
  const holder = document.createElement('div');
  holder.className = 'swipe-wrap';
  card.replaceWith(holder);
  holder.append(u, card);
  card._under = u;
  if (isSaved(card._story.id)) u.classList.add('is-saved');
}

// Pull down at the top of the page to refresh.
export function pullToRefresh(onRefresh) {
  const ind = document.createElement('div');
  ind.className = 'ptr';
  ind.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
  document.body.append(ind);
  let y0 = null, d = 0, busy = false;
  addEventListener('touchstart', e => {
    if (busy || scrollY > 0 || document.documentElement.classList.contains('brief-open') || e.target.closest('.chart-svg')) return;
    y0 = e.touches[0].clientY; d = 0;
  }, { passive: true });
  addEventListener('touchmove', e => {
    if (y0 === null) return;
    d = Math.max(0, e.touches[0].clientY - y0);
    if (d <= 0 || scrollY > 0) return;
    const p = Math.min(1, d / 110);
    ind.style.setProperty('--p', p);
    ind.classList.add('show');
    ind.classList.toggle('armed', p >= 1);
  }, { passive: true });
  addEventListener('touchend', async () => {
    if (y0 === null) return;
    y0 = null;
    if (d < 110) { ind.classList.remove('show', 'armed'); return; }
    busy = true; tick(12);
    ind.classList.add('spin');
    try { await onRefresh(); } finally {
      setTimeout(() => { ind.classList.remove('show', 'armed', 'spin'); busy = false; }, 400);
    }
  });
}
