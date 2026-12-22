import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** Shows typed text properly: blank lines make paragraphs, "- " lines become bullets, "1. " lines become numbered steps. */
export function Rich({ text, className }: { text: string; className?: string }) {
  const blocks: ReactNode[] = []
  let para: string[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flushPara = () => { if (para.length) blocks.push(<p key={blocks.length} className="whitespace-pre-wrap break-words">{para.join('\n')}</p>); para = [] }
  const flushList = () => {
    if (!list) return
    const Tag = list.ordered ? 'ol' : 'ul'
    blocks.push(<Tag key={blocks.length} className={cn('space-y-1 pl-5', list.ordered ? 'list-decimal' : 'list-disc')}>{list.items.map((t, i) => <li key={i} className="break-words pl-1">{t}</li>)}</Tag>)
    list = null
  }
  for (const line of text.split('\n')) {
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    if (bullet || num) {
      flushPara()
      const ordered = !!num
      if (list && list.ordered !== ordered) flushList()
      list ??= { ordered, items: [] }
      list.items.push((bullet ?? num)![1])
    } else if (!line.trim()) { flushPara(); flushList() }
    else { flushList(); para.push(line) }
  }
  flushPara(); flushList()
  if (!blocks.length) return null
  return <div className={cn('max-w-[72ch] space-y-2 text-sm leading-6 text-foreground/90', className)}>{blocks}</div>
}

/** A row of headline numbers at the top of a page. */
export function Stats({ items }: { items: [label: string, value: number, bad?: boolean][] }) {
  return (
    <dl className="mb-8 grid grid-cols-2 gap-6 border-t border-border pt-5 sm:max-w-2xl sm:grid-cols-4">
      {items.map(([k, v, bad]) => (
        <div key={k}>
          <dt className="text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground">{k}</dt>
          <dd className={cn('mt-1 text-2xl font-semibold tabular-nums tracking-tight', bad && v > 0 && 'text-destructive')}>{v.toLocaleString('en-ZA')}</dd>
        </div>
      ))}
    </dl>
  )
}
