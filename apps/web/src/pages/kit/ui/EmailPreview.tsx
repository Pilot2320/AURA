import logo from '@aura/email-templates/assets/aura-logo.png'
import loginCode from '@aura/email-templates/templates/login-code.html?raw'
import newLogin from '@aura/email-templates/templates/new-login.html?raw'
import verifyEmail from '@aura/email-templates/templates/verify-email.html?raw'
import { useState } from 'react'
import { GlassPanel, Segmented } from '@/shared/ui'

const templates = {
  'verify-email': { label: 'Подтверждение почты', html: verifyEmail },
  'login-code': { label: 'Код входа', html: loginCode },
  'new-login': { label: 'Новый вход', html: newLogin },
} as const
type TemplateKey = keyof typeof templates

/** Пример данных — так письмо увидит игрок. Бэкенд подставляет то же самое (README пакета) */
const sample: Record<string, string> = {
  nickname: 'maxwell',
  code: '482913',
  expires_minutes: '10',
  device: 'Chrome на Windows',
  location: 'Москва, Россия',
  time: '6 октября, 14:32 (МСК)',
  secure_url: '#',
  support_url: '#',
  ...Object.fromEntries([...'482913'].map((d, i) => [`code_${i + 1}`, d])),
}

/** Как сделает бэкенд: подставить переменные; эмблему-вложение (cid:) в превью заменяем на файл */
const fill = (html: string) =>
  html.replace(/\{\{(\w+)\}\}/g, (_, key: string) => sample[key] ?? '').replaceAll('cid:aura-logo', logo)

const options = (Object.keys(templates) as TemplateKey[]).map((value) => ({
  value,
  label: templates[value].label,
}))

/** Витрина писем: шаблоны из packages/email-templates с примерами данных */
export function EmailPreview() {
  const [key, setKey] = useState<TemplateKey>('verify-email')
  return (
    <GlassPanel as="section" corners className="kit__card kit__emails glass-volume">
      <div className="kit__title">
        <span className="kit__letter">@</span>
        <h2>Письма</h2>
      </div>
      <p className="kit__text">
        Шаблоны для сервиса auth (packages/email-templates). Вёрстка табличная, работает в Gmail, Outlook,
        Яндекс.
      </p>
      <Segmented label="Шаблон письма" options={options} value={key} onChange={setKey} />
      <iframe className="kit__email-frame" title={templates[key].label} srcDoc={fill(templates[key].html)} />
    </GlassPanel>
  )
}
