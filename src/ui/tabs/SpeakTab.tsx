import { Synthesizer } from '../Synthesizer'

export function SpeakTab({ device }: { device: 'webgpu' | 'wasm' }) {
  return (
    <>
      <div className="hero">
        <h2 className="display">Hindi, Marathi and English in one sentence.</h2>
        <p className="lead">
          Type the way you speak. One voice reads it all, on this device, with no internet.
        </p>
      </div>
      <Synthesizer device={device} />
    </>
  )
}
