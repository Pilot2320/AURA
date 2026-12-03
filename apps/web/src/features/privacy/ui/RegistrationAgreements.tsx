import { useId } from 'react'
import { Checkbox } from '@/shared/ui'
import './privacy.css'

export interface AgreementSelection {
  terms: boolean
  personalData: boolean
}

/** Подключается к регистрации после публикации документов и серверного контракта #81. */
export function RegistrationAgreements({
  value,
  onChange,
  error,
  disabled,
}: {
  value: AgreementSelection
  onChange: (value: AgreementSelection) => void
  error?: string
  disabled?: boolean
}) {
  const descriptionId = useId()
  return (
    <fieldset className="registration-agreements" disabled={disabled} aria-describedby={descriptionId}>
      <legend>Подтверждения</legend>
      <div className="registration-agreements__item">
        <Checkbox
          name="termsAcceptance"
          checked={value.terms}
          onChange={(event) => onChange({ ...value, terms: event.target.checked })}
          required
          aria-invalid={!!error || undefined}
        >
          Принятие условий использования
        </Checkbox>
        <a href="/legal/terms" target="_blank" rel="noopener noreferrer">
          Открыть условия использования
        </a>
      </div>
      <div className="registration-agreements__item">
        <Checkbox
          name="personalDataConsent"
          checked={value.personalData}
          onChange={(event) => onChange({ ...value, personalData: event.target.checked })}
          required
          aria-invalid={!!error || undefined}
        >
          Согласие на обработку данных
        </Checkbox>
        <a href="/legal/consent" target="_blank" rel="noopener noreferrer">
          Открыть отдельное согласие
        </a>
      </div>
      <p
        id={descriptionId}
        role={error ? 'alert' : undefined}
        className={error ? 'registration-agreements__error' : undefined}
      >
        {error || 'Цели и состав данных описаны в отдельном согласии и политике обработки данных.'}
      </p>
    </fieldset>
  )
}
