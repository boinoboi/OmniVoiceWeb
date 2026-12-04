import { Placeholder } from './Placeholder'
import { useT } from '../i18n/useI18n'

export function ConverseTab() {
  const t = useT()
  return <Placeholder title={t('converse.title')} text={t('converse.text')} />
}
