import { domAnimation, LazyMotion } from 'motion/react'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { PasswordRecovery } from '../../src/features/auth/ui/PasswordRecovery'
import { GlassPanel, Select } from '../../src/shared/ui'
import '../../src/app/styles/index.css'
import './preview.css'

const scenarios = [
  { value: 'email', label: 'Ввод почты' },
  { value: 'email-pending', label: 'Запрос письма' },
  { value: 'email-error', label: 'Ошибка запроса' },
  { value: 'password', label: 'Код и новый пароль' },
  { value: 'code-error', label: 'Неверный код' },
  { value: 'expired', label: 'Код истёк' },
  { value: 'resend', label: 'Повторная отправка' },
  { value: 'saving', label: 'Сохранение пароля' },
  { value: 'success', label: 'Успех' },
] as const
type Scenario = (typeof scenarios)[number]['value']

function Preview() {
  const [scenario, setScenario] = useState<Scenario>('email')
  const [email, setEmail] = useState('')
  const [notice, setNotice] = useState('')
  const [started, setStarted] = useState(Date.now)
  const back = () => setNotice('В приложении здесь откроется форма входа с сохранённым адресом назначения.')
  const show = (value: Scenario) => {
    setScenario(value)
    setStarted(Date.now())
    setNotice('')
  }

  return (
    <main className="recovery-preview">
      <header className="recovery-preview__toolbar">
        <h1>Восстановление пароля</h1>
        <p>
          Предпросмотр интерфейса. Отправка писем и изменение пароля ещё не подключены. Состояния выбираются
          вручную.
        </p>
        <Select aria-label="Состояние предпросмотра" value={scenario} onChange={show} options={scenarios} />
      </header>
      <GlassPanel className="recovery-preview__card glass-volume" as="section">
        {scenario.startsWith('email') ? (
          <PasswordRecovery
            key={scenario}
            step="email"
            initialEmail={email}
            pending={scenario === 'email-pending'}
            error={
              scenario === 'email-error'
                ? 'Не удалось запросить письмо. Доступна повторная попытка.'
                : undefined
            }
            onRequest={(value) => {
              setEmail(value)
              setNotice(
                'Почта заполнена корректно. Для просмотра следующего экрана доступно состояние «Код и новый пароль».',
              )
            }}
            onBack={back}
          />
        ) : scenario === 'success' ? (
          <PasswordRecovery step="success" onBack={back} />
        ) : (
          <PasswordRecovery
            key={scenario}
            step="password"
            email={email || 'player@example.com'}
            expiresAt={scenario === 'expired' ? started - 1 : started + 600_000}
            resendAvailableAt={scenario === 'expired' || scenario === 'resend' ? started : started + 30_000}
            pending={scenario === 'saving' ? 'confirm' : scenario === 'resend' ? 'resend' : undefined}
            codeError={
              scenario === 'code-error' ? 'Код не подошёл. Нужен код из последнего письма.' : undefined
            }
            onConfirm={() =>
              setNotice(
                'Поля заполнены корректно. Для просмотра результата доступно состояние «Успех». Пароль не изменён.',
              )
            }
            onResend={() => setNotice('Здесь будет запрос нового письма после подключения API.')}
            onChangeEmail={() => show('email')}
            onBack={back}
          />
        )}
        {notice && (
          <p className="recovery-preview__notice" role="status">
            {notice}
          </p>
        )}
      </GlassPanel>
    </main>
  )
}

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <LazyMotion features={domAnimation} strict>
        <Preview />
      </LazyMotion>
    </StrictMode>,
  )
