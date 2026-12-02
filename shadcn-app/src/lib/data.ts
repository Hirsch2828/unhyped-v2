export const HE = (() => { try { return localStorage.getItem('unhyped.lang') === 'he' } catch { return false } })()
export const T = (en: string, he: string) => (HE ? he : en)

export type Topic = { slug: string; name_en: string; name_he?: string; kind?: string; ticker?: string | null; last_run_at?: string }
export type Label = 'official' | 'report' | 'rumor'
export type Card = { id: string; headline: { en: string; he?: string }; bottom_line?: string; bottom_line_he?: string; label: Label; importance: number; sources?: { url: string; title?: string; source?: string }[]; updated_at: string }
export type Sections = Record<string, any>
export type Story = Card & { sections: { en: Sections; he?: Sections }; topics: Topic }
export type Quote = { price: number; change: number; change_pct: number; high: number; low: number }

async function get<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}
export const api = {
  topics: () => get<{ topics: Topic[] }>('/api/stories?topics=1').then(r => r.topics),
  feed: (slug: string) => get<{ topic: Topic; stories: Card[] }>(`/api/stories?topic=${encodeURIComponent(slug)}`),
  story: (id: string) => get<{ story: Story }>(`/api/stories?id=${encodeURIComponent(id)}`).then(r => r.story),
  quote: (sym: string) => get<Quote>(`/api/quote?symbol=${encodeURIComponent(sym)}`),
}

export const topicName = (t?: Topic) => (t ? (HE && t.name_he) || t.name_en : '')
export const headline = (s: Card) => (HE && s.headline.he) || s.headline.en
export const LABELS: Record<Label, string> = { official: T('OFFICIAL', 'רשמי'), report: T('REPORT', 'דיווח'), rumor: T('RUMOR', 'שמועה') }
export const nStories = (n: number) => (HE ? (n === 1 ? 'כתבה אחת' : `${n} כתבות`) : `${n} ${n === 1 ? 'story' : 'stories'}`)
export function timeAgo(iso?: string) {
  if (!iso) return ''
  const m = Math.round((Date.now() - +new Date(iso)) / 60000)
  if (m < 60) return HE ? `לפני ${Math.max(m, 1)} דק׳` : `${Math.max(m, 1)}m ago`
  const h = Math.round(m / 60)
  if (h < 24) return HE ? `לפני ${h} שע׳` : `${h}h ago`
  const d = Math.round(h / 24)
  return HE ? (d === 1 ? 'אתמול' : `לפני ${d} ימים`) : `${d}d ago`
}
export const topicVar = (slug?: string) => ({ ['--topic' as any]: `var(--${slug}, var(--foreground))` })

// prefs from the main app (same localStorage keys), default to the three launch topics
export function prefs(): { topics: string[]; default: string } {
  try { const p = JSON.parse(localStorage.getItem('unhyped.prefs') || 'null'); if (p?.topics?.length) return p } catch {}
  return { topics: ['nvidia', 'tesla', 'ai'], default: 'nvidia' }
}
export function setLang(he: boolean) { try { localStorage.setItem('unhyped.lang', he ? 'he' : 'en') } catch {} ; location.reload() }
export function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark')
  try { localStorage.setItem('unhyped.theme', dark ? 'dark' : 'light') } catch {}
}
const FILLER = /^(not enough info(rmation)?|not relevant|n\/a|none|—|-|אין מספיק מידע|לא רלוונטי)\.?$/i
export const has = (v: any) => Array.isArray(v) ? v.length > 0 : typeof v === 'string' && v.trim() !== '' && !FILLER.test(v.trim())
