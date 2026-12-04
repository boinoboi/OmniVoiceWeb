export function Placeholder({ title, text }: { title: string; text: string }) {
  return (
    <section className="card empty">
      <h2>{title}</h2>
      <p className="muted">{text}</p>
      <span className="soon">Coming in this build</span>
    </section>
  )
}
