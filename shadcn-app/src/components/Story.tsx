import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowUpRight, Bookmark, CalendarDays, ChevronLeft, Share, TrendingDown, TrendingUp, Volume2 } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { HE, T, api, has, headline, timeAgo, topicName, topicVar, type Card as StoryCard, type Story as S } from '@/lib/data'
import { LabelBadge } from '@/components/bits'
import { Header } from '@/components/Feed'

const SECTIONS: [string, string][] = [
  ['what_happened', T('What happened', 'מה קרה')], ['background', T('Background', 'רקע')], ['timeline', T('Timeline', 'ציר זמן')],
  ['why_it_matters', T('Why it matters', 'למה זה חשוב')], ['impact_company', T('Company impact', 'השפעה על החברה')],
  ['impact_stock', T('How it could affect the stock', 'איך זה יכול להשפיע על המניה')], ['for_you', T('What it means for you', 'מה זה אומר עבורך')],
  ['bull_bear', T('Bull vs. Bear', 'שורים מול דובים')], ['analysts', T('Analysts', 'אנליסטים')],
  ['what_to_watch', T('What to watch next', 'מה לעקוב אחריו')], ['unknowns', T('Still unknown', 'מה עוד לא ידוע')], ['key_terms', T('Key terms', 'מושגים')],
]

function Body({ k, sec }: { k: string; sec: Record<string, any> }) {
  const p = 'text-[16px] leading-[25px] text-foreground/90'
  if (k === 'timeline') return <ol className="grid gap-3 border-s ps-4">{sec.timeline.map((t: any, i: number) => <li key={i} className={p}><b className="block text-[13px] font-semibold text-muted-foreground tnum">{t.date}</b>{t.event}</li>)}</ol>
  if (k === 'key_terms') return <dl className="grid gap-3">{sec.key_terms.map((t: any, i: number) => <div key={i}><dt className="font-semibold">{t.term}</dt><dd className={cn(p, 'text-muted-foreground')}>{t.meaning}</dd></div>)}</dl>
  if (k === 'bull_bear') return (
    <div className="grid gap-3">
      <div className="rounded-xl bg-up/8 p-3"><b className="flex items-center gap-1.5 text-[13px] font-semibold text-up"><TrendingUp className="size-4" />{T('Bull case', 'תרחיש שורי')}</b><p className={cn(p, 'mt-1')}>{sec.bull_case}</p></div>
      <div className="rounded-xl bg-down/8 p-3"><b className="flex items-center gap-1.5 text-[13px] font-semibold text-down"><TrendingDown className="size-4" />{T('Bear case', 'תרחיש דובי')}</b><p className={cn(p, 'mt-1')}>{sec.bear_case}</p></div>
    </div>
  )
  return <p className={cn(p, 'whitespace-pre-line')}>{sec[k]}</p>
}

export function Story() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const [s, setS] = useState<S | null>(null)
  const [next, setNext] = useState<StoryCard | null>(null)
  const [all, setAll] = useState(false)
  const [err, setErr] = useState(false)
  useEffect(() => { scrollTo(0, 0); setS(null); setAll(false); api.story(id).then(setS).catch(() => setErr(true)) }, [id])
  useEffect(() => {
    if (!s) return
    api.feed(s.topics.slug).then(f => { const i = f.stories.findIndex(x => x.id === s.id); setNext(f.stories[i + 1] || f.stories.find(x => x.id !== s.id) || null) }).catch(() => {})
  }, [s])

  const en = s?.sections.en || {}
  const sec = { ...en, ...(HE ? s?.sections.he || {} : {}) }
  const pick = (k: string) => (HE && has(s?.sections.he?.[k]) ? s!.sections.he![k] : en[k])
  const show = SECTIONS.filter(([k]) => k === 'bull_bear' ? has(sec.bull_case) && has(sec.bear_case) : has(sec[k]))
  const srcs = s?.sources || []
  const kn = (sec.key_numbers || []).filter((x: any) => x?.value).slice(0, 6)
  const imp = s?.importance ?? 0
  const tier = imp >= 8 ? T('High importance', 'חשיבות גבוהה') : imp >= 6 ? T('Medium importance', 'חשיבות בינונית') : T('Low importance', 'חשיבות נמוכה')
  const back = () => (document.referrer.startsWith(location.origin) || history.length > 1 ? nav(-1) : nav('/'))

  return (
    <div style={topicVar(s?.topics.slug)} className="mx-auto min-h-dvh max-w-[480px] px-4 pb-16">
      <Header left={<Button variant="ghost" size="icon" className="size-11 -ms-2 rounded-full" onClick={back} aria-label={T('Back', 'חזרה')}><ChevronLeft className="size-6 rtl:-scale-x-100" /></Button>} />
      {err && <p className="mt-10 text-center text-muted-foreground">{T('Could not load this story.', 'לא הצלחנו לטעון את הכתבה.')}</p>}
      {!s && !err && <div className="mt-4 grid gap-3"><Skeleton className="h-6 w-40" /><Skeleton className="h-28" /><Skeleton className="h-40 rounded-2xl" /></div>}
      {s && (
        <article className="animate-in fade-in-0 duration-300">
          <p className="mt-2 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{topicName(s.topics)} · {T('Story', 'כתבה')}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground tnum">
            <LabelBadge label={s.label} />
            <a href="#sources" className="underline-offset-2 hover:underline">{T(`${srcs.length} ${srcs.length === 1 ? 'source' : 'sources'}`, srcs.length === 1 ? 'מקור אחד' : `${srcs.length} מקורות`)}</a>
            <span>· {timeAgo(s.updated_at)}</span>
          </div>
          <h1 className="mt-3 text-[30px] leading-[36px] font-extrabold text-balance tracking-[-0.03em]">{headline(s)}</h1>
          {has(pick('label_reason')) && <p className="mt-2 text-[14px] leading-5 text-muted-foreground">{pick('label_reason')}</p>}
          <div className="mt-4 flex gap-2">
            {[[Bookmark, T('Save', 'שמירה')], [Volume2, T('Listen', 'האזנה')], [Share, T('Share', 'שיתוף')]].map(([I, l]: any) => (
              <Button key={l} variant="outline" className="h-10 rounded-full bg-card px-4 shadow-none" onClick={() => l === T('Share', 'שיתוף') && navigator.share?.({ title: headline(s), url: location.href }).catch(() => {})}><I className="size-4" />{l}</Button>
            ))}
          </div>

          <Card className="mt-5 gap-2 rounded-2xl border-topic/25 py-4 shadow-none" style={{ background: 'color-mix(in srgb, var(--topic) 9%, var(--card))' }}>
            <CardContent className="px-4"><p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{T('Bottom line', 'השורה התחתונה')}</p>
              <p className="mt-1.5 text-[17px] leading-[26px] font-medium">{pick('bottom_line')}</p></CardContent>
          </Card>

          {has(pick('what_changed')) && <Card className="mt-3 gap-1 rounded-2xl py-4 shadow-none"><CardContent className="px-4"><p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{T('What changed', 'מה השתנה')}</p><p className="mt-1.5 text-[15px] leading-[22px]">{pick('what_changed')}</p></CardContent></Card>}

          {kn.length > 0 && (
            <Card className="mt-3 gap-2 rounded-2xl py-4 shadow-none"><CardContent className="px-4">
              <p className="text-[12px] font-semibold tracking-wide text-muted-foreground uppercase">{T('Key numbers', 'מספרים חשובים')}</p>
              <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3">{kn.map((x: any, i: number) => <div key={i}><b className="block text-[20px] leading-6 font-semibold tracking-[-0.02em] tnum">{x.value}</b><span className="text-[13px] leading-[18px] text-muted-foreground">{x.what}</span></div>)}</div>
            </CardContent></Card>
          )}

          <Card className="mt-3 gap-1 rounded-2xl py-4 shadow-none"><CardContent className="px-4">
            <div className="flex items-center gap-2.5"><span className="flex gap-[3px]">{[0, 1, 2].map(k => <i key={k} className={cn('h-1.5 w-3.5 rounded-full', k < (imp >= 8 ? 3 : imp >= 6 ? 2 : 1) ? 'bg-topic' : 'bg-muted')} />)}</span><b className="text-[15px] font-semibold">{tier}</b></div>
            {has(pick('importance_reason')) && <p className="mt-1.5 text-[14px] leading-5 text-muted-foreground">{pick('importance_reason')}</p>}
          </CardContent></Card>

          {show.length > 0 && (
            <Card className="mt-3 gap-0 rounded-2xl py-0 shadow-none">
              <Accordion type="multiple" className="px-4">
                {show.map(([k, label]) => (
                  <AccordionItem key={k} value={k}>
                    <AccordionTrigger className="min-h-12 items-center py-3 text-[16px] font-medium tracking-[-0.01em] hover:no-underline">
                      <span className="flex items-center gap-2">{k === 'what_to_watch' && <CalendarDays className="size-4 text-topic" />}{label}</span>
                    </AccordionTrigger>
                    <AccordionContent className="pb-4"><Body k={k} sec={sec} /></AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </Card>
          )}

          <section id="sources" className="mt-6 scroll-mt-16">
            <p className="mb-2 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{T('Sources', 'מקורות')}</p>
            <Card className="gap-0 divide-y rounded-2xl py-0 shadow-none">
              {srcs.slice(0, all ? srcs.length : 3).map((x: any, i) => (
                <a key={i} href={x.url} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 px-4 py-3 text-[14px] leading-5 no-underline hover:bg-muted/60">
                  <span className="flex-1"><b className="font-semibold">{x.publisher || T('Source', 'מקור')}</b>: {x.title || x.url}</span><ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground rtl:-scale-x-100" />
                </a>
              ))}
            </Card>
            {srcs.length > 3 && !all && <Button variant="outline" className="mt-2 h-11 w-full rounded-xl bg-card shadow-none" onClick={() => setAll(true)}>{T(`Show all ${srcs.length} sources`, `הצגת כל ${srcs.length} המקורות`)}</Button>}
          </section>

          {next && (
            <section className="mt-8">
              <p className="mb-2 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{T(`Up next in ${topicName(s.topics)}`, `הבא ב${topicName(s.topics)}`)}</p>
              <Card className="cursor-pointer gap-0 rounded-2xl py-4 shadow-none transition-[transform,opacity] duration-300 ease-ios active:scale-[0.985] active:opacity-85" onClick={() => nav(`/story/${next.id}`)}>
                <CardContent className="px-4"><div className="flex items-center gap-2"><LabelBadge label={next.label} /><span className="text-xs text-muted-foreground">{timeAgo(next.updated_at)}</span></div>
                  <h3 className="mt-2.5 text-[18px] leading-6 font-bold tracking-[-0.02em]">{headline(next)}</h3></CardContent>
              </Card>
            </section>
          )}
        </article>
      )}
    </div>
  )
}
