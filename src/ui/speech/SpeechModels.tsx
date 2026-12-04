import { SPEECH_MODELS } from '../../engine/speech/models'
import { useSpeech } from '../useSpeech'
import { ModelGate } from './ModelGate'

export function SpeechModels() {
  const speech = useSpeech()
  return (
    <section className="card" aria-labelledby="speech-models-h">
      <div className="card-head">
        <h2 id="speech-models-h">Speech and translation models</h2>
      </div>
      <p className="muted small">
        Downloaded once from Hugging Face, then used offline. Sizes are approximate.
      </p>
      {speech.error && speech.error !== 'cancelled' && <p className="notice err" role="alert">{speech.error}</p>}
      <div className="sp-list">
        {SPEECH_MODELS.map((m) =>
          m.id === 'mt-lite' ? (
            <div className="sp-gate" key={m.id}>
              <div className="sp-gate-head">
                <div>
                  <strong>{m.label}</strong>
                  <span className="muted small sp-meta">About {m.approxMB} MB per language pair · {m.license}</span>
                </div>
              </div>
              <p className="muted small">Pairs download on demand in the Translate tab.</p>
            </div>
          ) : (
            <ModelGate
              key={m.id}
              label={m.label}
              sizeMB={m.approxMB}
              license={m.license}
              hfIds={[m.hfId]}
              progress={speech.progress}
              onDownload={
                m.kind === 'asr'
                  ? () => speech.load(m.id)
                  : () => speech.translate('Hello.', 'en', 'hi', 'nllb').then(() => undefined)
              }
            />
          ),
        )}
      </div>
    </section>
  )
}
