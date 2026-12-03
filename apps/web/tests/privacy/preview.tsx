/** Изолированный предпросмотр. Серверные согласия и регистрация здесь не создаются. */
import { domAnimation, LazyMotion } from 'motion/react'
import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CookieNotice } from '../../src/features/privacy/ui/CookieNotice'
import { LegalLinks } from '../../src/features/privacy/ui/LegalLinks'
import { RegistrationAgreements } from '../../src/features/privacy/ui/RegistrationAgreements'
import { Button } from '../../src/shared/ui'
import '../../src/app/styles/index.css'
import './preview.css'

function Preview() {
  const [selection, setSelection] = useState({ terms: false, personalData: false })
  const [error, setError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  return (
    <LazyMotion features={domAnimation}>
      <main className="privacy-preview">
        <h1>Подтверждения при регистрации</h1>
        <p>Предпросмотр интерфейса. Подключение к регистрации ожидает утверждения документов и задачи #81.</p>
        <form
          className="privacy-preview__form"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            if (!selection.terms || !selection.personalData) {
              setError('Для продолжения нужны оба подтверждения.')
              return
            }
            setConfirmed(true)
          }}
        >
          <RegistrationAgreements
            value={selection}
            error={error}
            onChange={(value) => {
              setSelection(value)
              setError('')
              setConfirmed(false)
            }}
          />
          <Button type="submit" variant="primary">
            Проверить подтверждения
          </Button>
          {confirmed && (
            <p role="status">Подтверждения выбраны. Это предпросмотр, серверная запись отсутствует.</p>
          )}
        </form>
        <LegalLinks />
      </main>
      <CookieNotice />
    </LazyMotion>
  )
}

const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <Preview />
    </StrictMode>,
  )
