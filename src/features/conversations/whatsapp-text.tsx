import { Fragment, type ReactNode } from 'react'

type WaMark = 'bold' | 'italic' | 'strike' | 'mono'

type WaSegment =
  | { kind: 'text'; value: string }
  | { kind: WaMark; value: string }

const WA_TOKEN =
  /(\*[^*\n]+\*|_[^_\n]+_|~[^~\n]+~|```[^`\n]+```)/g

function stripDelimiters(token: string): { kind: WaMark; value: string } | null {
  if (token.startsWith('```') && token.endsWith('```') && token.length >= 6) {
    return { kind: 'mono', value: token.slice(3, -3) }
  }
  if (token.startsWith('*') && token.endsWith('*') && token.length >= 3) {
    return { kind: 'bold', value: token.slice(1, -1) }
  }
  if (token.startsWith('_') && token.endsWith('_') && token.length >= 3) {
    return { kind: 'italic', value: token.slice(1, -1) }
  }
  if (token.startsWith('~') && token.endsWith('~') && token.length >= 3) {
    return { kind: 'strike', value: token.slice(1, -1) }
  }
  return null
}

export function parseWhatsAppText(text: string): WaSegment[] {
  const segments: WaSegment[] = []
  let lastIndex = 0

  for (const match of text.matchAll(WA_TOKEN)) {
    const index = match.index ?? 0
    if (index > lastIndex) {
      segments.push({ kind: 'text', value: text.slice(lastIndex, index) })
    }
    const token = match[0] ?? ''
    const marked = stripDelimiters(token)
    if (marked) {
      segments.push(marked)
    } else {
      segments.push({ kind: 'text', value: token })
    }
    lastIndex = index + token.length
  }

  if (lastIndex < text.length) {
    segments.push({ kind: 'text', value: text.slice(lastIndex) })
  }

  return segments
}

function renderSegment(segment: WaSegment, key: string): ReactNode {
  switch (segment.kind) {
    case 'text':
      return <Fragment key={key}>{segment.value}</Fragment>
    case 'bold':
      return (
        <strong key={key} className="font-semibold">
          {segment.value}
        </strong>
      )
    case 'italic':
      return (
        <em key={key} className="italic">
          {segment.value}
        </em>
      )
    case 'strike':
      return (
        <s key={key} className="line-through">
          {segment.value}
        </s>
      )
    case 'mono':
      return (
        <code
          key={key}
          className="rounded-sm bg-light-surface-container px-0.5 font-mono text-[0.92em]"
        >
          {segment.value}
        </code>
      )
  }
}

type WhatsAppTextProps = {
  text: string
  className?: string
}

/** Renderiza markup de WhatsApp (*negrita*, _cursiva_, ~tachado~, ```mono```). */
export function WhatsAppText({ text, className }: WhatsAppTextProps) {
  const segments = parseWhatsAppText(text)

  return (
    <p className={className}>
      {segments.map((segment, index) =>
        renderSegment(segment, `${segment.kind}-${index}`),
      )}
    </p>
  )
}
