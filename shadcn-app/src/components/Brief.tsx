import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { HE, T, headline, nStories, timeAgo, topicName, topicVar, type Card, type Topic } from '@/lib/data'
import { Importance, LabelBadge } from '@/components/bits'

const SLIDE_MS = 7000
export function pickBrief(stories: Card[]) {
  const day = stories.filter(s => Date.now() - +new Date(s.updated_at) < 864e5)
  const pool = day.length >= 3 ? day : stories.slice(0, 8)
  return [...pool].sort((a, b) => b.importance - a.importance).slice(0, 5)
}

export function Brief({ topic, stories, next, onClose, onNext, onOpen }: {
  topic: Topic; stories: Card[]; next?: Topic; onClose: () => void; onNext: (slug: string) => void; onOpen: (id: string) => void
}) {
  const total = stories.length + 1
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const [i, setI] = useState(0)
  const [paused, setPaused] = useState(reduce)
  const [t, setT] = useState(0)
  const acc = useRef(0), start = useRef(performance.now())

  const go = useCallback((n: number) => { setI(Math.max(0, Math.min(total - 1, n))); acc.current = 0; start.current = performance.now(); setT(0) }, [total])
  useEffect(() => {
    if (paused || i >= total - 1) return
    start.current = performance.now()
    let raf = 0
    const f = (now: number) => {
      const v = acc.current + (now - start.current)
      if (v >= SLIDE_MS) { go(i + 1); return }
      setT(v); raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => { cancelAnimationFrame(raf); acc.current += performance.now() - start.current }
  }, [i, paused, total, go])
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === (HE ? 'ArrowLeft' : 'ArrowRight')) go(i + 1)
      else if (e.key === (HE ? 'ArrowRight' : 'ArrowLeft')) go(i - 1)
      else if (e.key === ' ') { e.preventDefault(); setPaused(p => !p) }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [i, go])

  const s = stories[i]
  const ctl = 'size-12 rounded-full bg-white/14 text-white hover:bg-white/22 disabled:opacity-35'
  return (
    <Dialog open onOpenChange={o => !o && onClose()}>
      <DialogContent showCloseButton={false} style={topicVar(topic.slug)}
        className="top-0 left-0 flex h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none border-0 p-0 text-white sm:max-w-none"
        aria-describedby={undefined}>
        <div className="absolute inset-0 -z-10" style={{ background: 'radial-gradient(120% 70% at 85% 0%, color-mix(in srgb, var(--topic) 55%, transparent), transparent 60%), #050607' }} />
        <div className="mx-auto flex h-full w-full max-w-[480px] flex-col px-5 pt-[calc(env(safe-area-inset-top)+10px)]">
          <div className="flex gap-1">
            {Array.from({ length: total }, (_, k) => (
              <span key={k} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
                <i className="block h-full origin-left bg-white rtl:origin-right" style={{ transform: `scaleX(${k < i ? 1 : k === i ? t / SLIDE_MS : 0})` }} />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <DialogTitle className="text-[13px] font-semibold tracking-wide text-white/80 uppercase">{topicName(topic)} · {T('Catch me up', 'תעדכן אותי')}</DialogTitle>
            <span className="ms-auto text-xs text-white/70 tnum">{s ? T(`${i + 1} of ${stories.length}`, `${i + 1} מתוך ${stories.length}`) : ''}</span>
            <Button variant="ghost" size="icon" className="size-11 rounded-full bg-white/12 text-white hover:bg-white/20 hover:text-white" onClick={onClose} aria-label={T('Close briefing', 'סגירת התדריך')}><X /></Button>
          </div>

          <article key={i} className="flex flex-1 flex-col justify-center animate-in fade-in-0 slide-in-from-bottom-2 duration-300">
            {s ? (
              <>
                <div className="flex items-center gap-2"><LabelBadge label={s.label} onDark /><span className="text-xs text-white/70 tnum">{timeAgo(s.updated_at)}</span><Importance n={s.importance} onDark /></div>
                <h2 className="mt-4 text-[32px] leading-[38px] font-extrabold text-balance tracking-[-0.03em]">{headline(s)}</h2>
                <p className="mt-4 text-[17px] leading-[26px] text-white/80">{(HE && s.bottom_line_he) || s.bottom_line}</p>
                <Button className="mt-6 h-12 self-start rounded-full bg-white px-5 text-[15px] text-black hover:bg-white/90" onClick={() => { setPaused(true); onOpen(s.id) }}>
                  {T('Read the full story', 'לכתבה המלאה')}<ArrowRight className="rtl:-scale-x-100" />
                </Button>
              </>
            ) : (
              <div className="text-center">
                <span className="mx-auto grid size-16 place-items-center rounded-full bg-white/14"><Check className="size-8" strokeWidth={2.4} /></span>
                <h2 className="mt-5 text-[30px] font-extrabold tracking-[-0.03em]">{T('You’re caught up', 'אתם מעודכנים')}</h2>
                <p className="mt-2 text-white/75">{T(`${nStories(stories.length)} on ${topicName(topic)}.`, `${nStories(stories.length)} על ${topicName(topic)}.`)}</p>
                <div className="mt-6 grid gap-2">
                  {next && <Button className="h-12 rounded-full bg-white text-black hover:bg-white/90" onClick={() => onNext(next.slug)}>{T(`Next: ${topicName(next)}`, `הבא: ${topicName(next)}`)}</Button>}
                  <Button variant="ghost" className="h-11 text-white/80 hover:bg-white/10 hover:text-white" onClick={() => { setPaused(false); go(0) }}>{T('Replay', 'מההתחלה')}</Button>
                  <Button variant="ghost" className="h-11 text-white/80 hover:bg-white/10 hover:text-white" onClick={onClose}>{T('Back to feed', 'חזרה לפיד')}</Button>
                </div>
              </div>
            )}
          </article>

          <div className="flex items-center justify-center gap-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+20px)]">
            <Button size="icon" className={ctl} disabled={i === 0} onClick={() => go(i - 1)} aria-label={T('Previous story', 'הכתבה הקודמת')}><ChevronLeft className="size-6 rtl:-scale-x-100" /></Button>
            <Button size="icon" className={cn('size-16 rounded-full bg-white text-black hover:bg-white/90')} onClick={() => setPaused(p => !p)} aria-label={paused ? T('Play', 'הפעלה') : T('Pause', 'השהיה')}>
              {paused ? <Play className="size-6" fill="currentColor" /> : <Pause className="size-6" fill="currentColor" />}
            </Button>
            <Button size="icon" className={ctl} disabled={i >= total - 1} onClick={() => go(i + 1)} aria-label={T('Next story', 'הכתבה הבאה')}><ChevronRight className="size-6 rtl:-scale-x-100" /></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
