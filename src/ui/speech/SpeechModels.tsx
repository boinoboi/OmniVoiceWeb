import { SPEECH_MODELS } from '../../engine/speech/models'
import { useSpeech } from '../useSpeech'
import { useBytes, useT } from '../i18n/useI18n'
import { useEngineText } from '../engineText'
import { ModelGate } from './ModelGate'

export function SpeechModels() {
  const speech = useSpeech()
  const t = useT()
  const tr = useEngineText()
  const bytes = useBytes()
  return (
    <section className="card" aria-labelledby="speech-models-h">
      <div className="card-head">
        <h2 id="speech-models-h">{t('speech.modelsTitle')}</h2>
      </div>
      <p className="muted small">{t('speech.modelsIntro')}</p>
      {speech.error && speech.error !== 'cancelled' && <p className="notice err" role="alert">{tr(speech.error)}</p>}
      <div className="sp-list">
        {SPEECH_MODELS.map((m) =>
          m.id === 'mt-lite' ? (
            <div className="sp-gate" key={m.id}>
              <div className="sp-gate-head">
                <div>
                  <strong>{m.label}</strong>
                  <span className="muted small sp-meta">{t('speech.perPair', { size: bytes(m.approxMB * 1024 * 1024), license: m.license })}</span>
                </div>
              </div>
              <p className="muted small">{t('speech.onDemand')}</p>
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
