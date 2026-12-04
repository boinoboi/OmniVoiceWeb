import { useId } from 'react'
import type { Language } from '../../engine/languages'
import { useT } from '../i18n/useI18n'
import { groupLanguages, languageLabel } from './languageGroups'

interface Props {
  label: string
  value: string
  onChange: (code: string) => void
  languages: readonly Language[]
  autoLabel?: string
  disabled?: boolean
}

export function LanguagePicker({ label, value, onChange, languages, autoLabel, disabled }: Props) {
  const id = useId()
  const t = useT()
  const { indian, world } = groupLanguages(languages)
  const current = languages.find((l) => l.code === value)
  const opts = (list: readonly Language[]) =>
    list.map((l) => (
      <option key={l.code} value={l.code} lang={l.code} dir={l.rtl ? 'rtl' : 'ltr'}>
        {languageLabel(l)}
      </option>
    ))
  return (
    <div className="sp-field">
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        className="select"
        value={value}
        disabled={disabled}
        dir={current?.rtl ? 'rtl' : 'ltr'}
        onChange={(e) => onChange(e.target.value)}
      >
        {autoLabel && <option value="">{autoLabel}</option>}
        {indian.length > 0 && <optgroup label={t('speech.indian')}>{opts(indian)}</optgroup>}
        {world.length > 0 && <optgroup label={t('speech.world')}>{opts(world)}</optgroup>}
      </select>
    </div>
  )
}
