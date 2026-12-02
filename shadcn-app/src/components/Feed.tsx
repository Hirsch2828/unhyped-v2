import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Bookmark, LayoutGrid, House, Moon, Play, Sun } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { HE, T, api, headline, nStories, prefs, setLang, timeAgo, toggleTheme, topicName, topicVar, type Card as StoryCard, type Quote, type Topic } from '@/lib/data'
import { Importance, LabelBadge, TopicIcon } from '@/components/bits'
import { Brief, pickBrief } from '@/components/Brief'

export function Header({ updated, left }: { updated?: string; left?: React.ReactNode }) {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  return (
    <header className="sticky top-0 z-20 -mx-4 bg-background/80 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl backdrop-saturate-150">
      <div className="flex h-14 items-center gap-2">
        {left ?? <Link to="/" className="text-[22px] font-extrabold tracking-[-0.04em] no-underline">unhyped<span className="text-topic">.</span></Link>}
        <span className="mx-auto text-xs text-muted-foreground tnum">{updated ? T(`Updated ${timeAgo(updated)}`, `עודכן ${timeAgo(updated)}`) : ''}</span>
        <Button variant="ghost" size="icon" className="size-11 rounded-full text-[13px] font-bold" onClick={() => setLang(!HE)} aria-label={T('Switch to Hebrew', 'Switch to English')}>{HE ? 'EN' : 'עב'}</Button>
        <Button variant="ghost" size="icon" className="size-11 rounded-full text-muted-foreground" onClick={() => { toggleTheme(); setDark(!dark) }} aria-label={T('Light or dark', 'בהיר או כהה')}>
          {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
        </Button>
      </div>
    </header>
  )
}

export function BottomNav({ active }: { active: 'home' | 'topics' | 'saved' }) {
  const items = [
    { k: 'home', href: '/', label: T('Home', 'בית'), Icon: House },
    { k: 'topics', href: 'https://unhyped-v2.vercel.app/?setup=1', label: T('Topics', 'נושאים'), Icon: LayoutGrid },
    { k: 'saved', href: 'https://unhyped-v2.vercel.app/?saved=1', label: T('Saved', 'שמורים'), Icon: Bookmark },
  ] as const
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/85 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-14 max-w-[480px]">
        {items.map(({ k, href, label, Icon }) => (
          <a key={k} href={href} className={cn('flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium no-underline transition-colors duration-200', active === k ? 'text-topic' : 'text-muted-foreground')}>
            <Icon className="size-[22px]" fill={active === k ? 'currentColor' : 'none'} strokeWidth={active === k ? 1.5 : 1.75} />{label}
          </a>
        ))}
      </div>
    </nav>
  )
}

function QuoteCard({ topic, count }: { topic: Topic; count: number }) {
  const [q, setQ] = useState<Quote | null>(null)
  useEffect(() => { setQ(null); if (topic.ticker) api.quote(topic.ticker).then(setQ).catch(() => {}) }, [topic.ticker])
  const pos = q && q.high > q.low ? Math.min(100, Math.max(0, ((q.price - q.low) / (q.high - q.low)) * 100)) : 50
  const up = (q?.change ?? 0) >= 0
  return (
    <Card className="mt-3 gap-3 rounded-2xl border-border/60 py-4 shadow-none">
      <CardContent className="px-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-[28px] leading-8 font-extrabold tracking-[-0.03em]">
              <span className="text-topic"><TopicIcon slug={topic.slug} size={26} /></span>{topicName(topic)}
            </h1>
            <p className="mt-1 text-[13px] text-muted-foreground tnum">{topic.ticker ? `${topic.ticker} · ${T('15-min delay', 'עיכוב 15 דק׳')}` : T(`${nStories(count)} in 24h`, `${nStories(count)} ב-24 שעות`)}</p>
          </div>
          {topic.ticker && (q ? (
            <div className="text-end">
              <div className="text-[28px] leading-8 font-semibold tracking-[-0.03em] tnum">${q.price.toFixed(2)}</div>
              <Badge variant="secondary" className={cn('mt-1 border-0 tnum', up ? 'bg-up/12 text-up' : 'bg-down/12 text-down')}>
                {up ? '+' : ''}{q.change.toFixed(2)} · {up ? '+' : ''}{q.change_pct.toFixed(2)}%
              </Badge>
            </div>
          ) : <Skeleton className="h-14 w-28" />)}
        </div>
        {topic.ticker && q && (
          <div className="mt-4" dir="ltr">
            <div className="relative h-1.5 rounded-full bg-muted">
              <div className="absolute inset-y-0 start-0 rounded-full bg-topic/70" style={{ width: `${pos}%` }} />
              <span className="absolute top-1/2 size-3.5 -translate-y-1/2 rounded-full border-2 border-topic bg-card -translate-x-1/2" style={{ insetInlineStart: `${pos}%` }} />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground tnum"><span>L {q.low.toFixed(2)}</span><span>{T('Day range', 'טווח יומי')}</span><span>H {q.high.toFixed(2)}</span></div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function StoryRow({ s, lead }: { s: StoryCard; lead?: boolean }) {
  const text = (HE && s.bottom_line_he) || s.bottom_line || ''
  return (
    <Link to={`/story/${s.id}`} className="block no-underline transition-[transform,opacity] duration-300 ease-ios active:scale-[0.985] active:opacity-85 active:duration-75">
      <Card className={cn('gap-0 rounded-2xl py-4 shadow-none', lead ? 'border-0 text-white' : 'border-border/60')}
        style={lead ? { background: 'linear-gradient(160deg, color-mix(in srgb, var(--topic) 75%, #000) 0%, #0b0d10 85%)' } : undefined}>
        <CardContent className="px-4">
          <div className="flex items-center gap-2">
            <LabelBadge label={s.label} onDark={lead} />
            <span className={cn('text-xs tnum', lead ? 'text-white/70' : 'text-muted-foreground')}>{timeAgo(s.updated_at)}</span>
            <Importance n={s.importance} onDark={lead} />
          </div>
          <h3 className={cn('mt-3 font-bold text-balance tracking-[-0.02em]', lead ? 'text-[24px] leading-[30px]' : 'text-[18px] leading-6')}>{headline(s)}</h3>
          {text && <p className={cn('mt-1.5 line-clamp-2 text-[15px] leading-[21px]', lead ? 'text-white/75' : 'text-muted-foreground')}>{text}</p>}
        </CardContent>
      </Card>
    </Link>
  )
}

export function Feed() {
  const p = useMemo(prefs, [])
  const [params, setParams] = useSearchParams()
  const slug = params.get('topic') || p.default
  const [topics, setTopics] = useState<Topic[]>([])
  const [data, setData] = useState<{ topic: Topic; stories: StoryCard[] } | null>(null)
  const [err, setErr] = useState(false)
  const [brief, setBrief] = useState(false)
  const nav = useNavigate()

  useEffect(() => { api.topics().then(setTopics).catch(() => setErr(true)) }, [])
  useEffect(() => { setData(null); setErr(false); api.feed(slug).then(setData).catch(() => setErr(true)) }, [slug])

  const mine = topics.filter(t => p.topics.includes(t.slug))
  const topic = data?.topic || topics.find(t => t.slug === slug)
  const stories = data?.stories || []
  const today = stories.filter(s => Date.now() - +new Date(s.updated_at) < 864e5).length
  const briefList = pickBrief(stories)
  const nextTopic = mine[(mine.findIndex(t => t.slug === slug) + 1) % Math.max(mine.length, 1)]

  return (
    <div style={topicVar(slug)} className="mx-auto min-h-dvh max-w-[480px] px-4 pb-[calc(96px+env(safe-area-inset-bottom))]">
      <Header updated={topic?.last_run_at} />
      <Tabs value={slug} onValueChange={v => setParams({ topic: v })} className="mt-1">
        <TabsList className="h-12 w-full rounded-2xl p-1">
          {(mine.length ? mine : [{ slug, name_en: slug }]).map(t => (
            <TabsTrigger key={t.slug} value={t.slug} style={topicVar(t.slug)} className="h-10 gap-1.5 rounded-xl text-[15px] data-[state=active]:shadow-sm">
              {t.slug === slug && <span className="size-1.5 rounded-full bg-topic" />}{(t.ticker && topicName(t).length > 14) ? t.ticker : topicName(t)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {topic ? <QuoteCard topic={topic} count={today} /> : <Skeleton className="mt-3 h-[112px] rounded-2xl" />}

      {briefList.length > 0 && (
        <button type="button" onClick={() => setBrief(true)} className="mt-3 flex w-full items-center gap-3.5 rounded-2xl border border-border/60 bg-card p-2.5 pe-4 text-start transition-[transform,opacity] duration-300 ease-ios active:scale-[0.985] active:opacity-85">
          <span className="grid size-11 place-items-center rounded-full bg-topic text-background"><Play className="size-4 translate-x-px" fill="currentColor" /></span>
          <span className="flex-1">
            <b className="block text-base leading-5 font-semibold tracking-[-0.01em]">{T('Catch me up', 'תעדכן אותי')}</b>
            <span className="text-[13px] text-muted-foreground tnum">{nStories(briefList.length)} · {briefList.length * 7} {T('sec', 'שנ׳')}</span>
          </span>
        </button>
      )}

      <h2 className="mt-6 mb-2.5 text-[13px] font-semibold tracking-wide text-muted-foreground uppercase">{T('Latest', 'אחרונות')}</h2>
      {err && <Card className="items-center gap-3 rounded-2xl py-6 shadow-none"><p className="text-muted-foreground">{T('Could not load stories.', 'לא הצלחנו לטעון.')}</p><Button variant="outline" onClick={() => location.reload()}>{T('Try again', 'נסו שוב')}</Button></Card>}
      <div className="grid gap-2.5">
        {!data && !err && [0, 1, 2].map(i => <Skeleton key={i} className="h-36 rounded-2xl" />)}
        {stories.map((s, i) => <StoryRow key={s.id} s={s} lead={i === 0} />)}
      </div>

      {brief && topic && <Brief topic={topic} stories={briefList} next={nextTopic?.slug !== slug ? nextTopic : undefined}
        onClose={() => setBrief(false)} onNext={t => { setBrief(false); setParams({ topic: t }) }} onOpen={id => nav(`/story/${id}`)} />}
      <BottomNav active="home" />
    </div>
  )
}
