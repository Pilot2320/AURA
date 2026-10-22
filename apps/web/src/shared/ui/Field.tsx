import { AnimatePresence, m as motion, useAnimationControls } from 'motion/react'
import { type ComponentPropsWithoutRef, type ReactNode, useEffect, useId, useState } from 'react'
import { cn } from '@/shared/lib'
import { dur, ease, shake } from '@/shared/lib/motion'
import { Icon } from './Icon'

type FieldProps = Omit<ComponentPropsWithoutRef<'input'>, 'children'> & {
  label: string
  error?: string
  /** Подсказка под полем, когда ошибки нет (например, индикатор надёжности пароля) */
  hint?: ReactNode
  /** Номер попытки отправки формы: поле с ошибкой вздрагивает при каждой неудачной отправке */
  attempt?: number
}

/** Поле ввода на стекле: подпись, ошибка с тряской, переключатель видимости пароля. */
export function Field({
  label,
  error,
  hint,
  attempt = 0,
  id,
  type = 'text',
  className,
  ...rest
}: FieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const msgId = `${inputId}-msg`
  const controls = useAnimationControls()
  const [reveal, setReveal] = useState(false)
  const isPassword = type === 'password'

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt — повторная тряска при каждой отправке
  useEffect(() => {
    if (error) controls.start(shake)
  }, [error, attempt, controls])

  return (
    <motion.div className={cn('field', error && 'field--error', className)} animate={controls}>
      <label className="field__label caps" htmlFor={inputId}>
        {label}
      </label>
      <div className="field__box">
        <input
          id={inputId}
          type={isPassword && reveal ? 'text' : type}
          className="field__input"
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? msgId : undefined}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            className="field__reveal"
            aria-label={reveal ? 'Скрыть пароль' : 'Показать пароль'}
            aria-pressed={reveal}
            onClick={() => setReveal((v) => !v)}
          >
            <Icon name={reveal ? 'eyeOff' : 'eye'} />
          </button>
        )}
      </div>
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p
            key="error"
            id={msgId}
            className="field__msg field__msg--error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0, transition: { duration: dur.base, ease: ease.out } }}
            exit={{ opacity: 0, transition: { duration: dur.fast } }}
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.div
            key="hint"
            id={msgId}
            className="field__msg"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            {hint}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.div>
  )
}
