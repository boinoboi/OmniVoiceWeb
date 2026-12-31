import { lazy, Suspense, type ReactNode } from 'react'
import { Shell } from './ui/shell/Shell'
import { SpeakTab } from './ui/tabs/SpeakTab'
import { useCapabilities } from './ui/useCapabilities'
import type { TabId } from './ui/shell/useHashRoute'
import { useT } from './ui/i18n/useI18n'

const ListenTab = lazy(() => import('./ui/tabs/ListenTab').then((m) => ({ default: m.ListenTab })))
const TranslateTab = lazy(() =>
  import('./ui/tabs/TranslateTab').then((m) => ({ default: m.TranslateTab })),
)
const ConverseTab = lazy(() =>
  import('./ui/tabs/ConverseTab').then((m) => ({ default: m.ConverseTab })),
)
const ModelsTab = lazy(() => import('./ui/tabs/ModelsTab').then((m) => ({ default: m.ModelsTab })))
const LabTab = lazy(() => import('./ui/tabs/LabTab').then((m) => ({ default: m.LabTab })))

export default function App() {
  const caps = useCapabilities()
  const { gpu, device, tier, storage } = caps

  const render = (id: TabId): ReactNode => {
    switch (id) {
      case 'speak':
        return <SpeakTab device={!gpu || gpu.available ? 'webgpu' : 'wasm'} />
      case 'listen':
        return <Lazy><ListenTab /></Lazy>
      case 'translate':
        return <Lazy><TranslateTab /></Lazy>
      case 'converse':
        return <Lazy><ConverseTab /></Lazy>
      case 'models':
        return <Lazy><ModelsTab gpu={gpu} device={device} tier={tier} storage={storage} /></Lazy>
      case 'lab':
        return <Lazy><LabTab gpu={gpu} /></Lazy>
    }
  }

  return <Shell render={render} />
}

function Lazy({ children }: { children: ReactNode }) {
  const t = useT()
  return (
    <Suspense fallback={<p className="muted small" role="status">{t('app.loading')}</p>}>{children}</Suspense>
  )
}
