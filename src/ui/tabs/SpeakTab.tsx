import { useEffect, useRef } from 'react'
import { Synthesizer } from '../Synthesizer'
import { clearHandoff, peekHandoff } from '../speech/handoff'

export function SpeakTab({ device }: { device: 'webgpu' | 'wasm' }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = peekHandoff('speak')
    if (!h) return
    clearHandoff('speak')
    const area = box.current?.querySelector('textarea')
    if (!area) return
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set?.call(area, h.text)
    area.dispatchEvent(new Event('input', { bubbles: true }))
  }, [])
  return (
    <>
      <div className="hero">
        <h2 className="display">Hindi, Marathi and English in one sentence.</h2>
        <p className="lead">
          Type the way you speak. One voice reads it all, on this device, with no internet.
        </p>
      </div>
      <div ref={box}>
        <Synthesizer device={device} />
      </div>
    </>
  )
}
