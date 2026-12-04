import { parseRich } from './core'

export function Rich({ text }: { text: string }) {
  return parseRich(text).map((p, i) =>
    p.tag === 'b' ? (
      <strong key={i}>{p.text}</strong>
    ) : p.tag === 'code' ? (
      <code key={i} className="mono">
        {p.text}
      </code>
    ) : (
      p.text
    ),
  )
}
