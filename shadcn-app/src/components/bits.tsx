import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { LABELS, type Label } from '@/lib/data'

const P: Record<string, string> = {
  tesla: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  nvidia: '<rect x="6" y="6" width="12" height="12" rx="1"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
  ai: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5a3 3 0 0 0-3-1z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
  arsenal: '<circle cx="12" cy="12" r="9"/><path d="m12 7 4 3-1.5 4.5h-5L8 10z"/>',
  robotics: '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M9 16h6"/>',
}
export function TopicIcon({ slug, size = 24 }: { slug: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden dangerouslySetInnerHTML={{ __html: P[slug] || '<circle cx="12" cy="12" r="4"/>' }} />
}

const LC: Record<Label, string> = {
  official: 'text-official bg-official/12',
  report: 'text-report bg-report/15',
  rumor: 'text-rumor bg-rumor/12',
}
export function LabelBadge({ label, onDark }: { label: Label; onDark?: boolean }) {
  return (
    <Badge variant="secondary" className={cn('rounded-full gap-1.5 px-2 py-0.5 text-[11px] font-semibold tracking-wide border-0', onDark ? 'bg-white/15 text-white' : LC[label], onDark && label === 'rumor' && 'bg-rumor text-white')}>
      <span className="size-1.5 rounded-full bg-current" />{LABELS[label] || label}
    </Badge>
  )
}

// 0-10 importance as ten thin bars
export function Importance({ n, onDark }: { n: number; onDark?: boolean }) {
  return (
    <span className="ms-auto flex gap-[2px]" aria-label={`Importance ${n} of 10`}>
      {Array.from({ length: 10 }, (_, i) => (
        <i key={i} className={cn('block h-[11px] w-[3px] rounded-[2px]', i < n ? (onDark ? 'bg-white' : 'bg-foreground') : (onDark ? 'bg-white/20' : 'bg-muted'))} />
      ))}
    </span>
  )
}
