import { AnimatePresence, m as motion, useAnimationControls } from 'motion/react'
import { useEffect, useId, useRef } from 'react'
import { cn } from '@/shared/lib'
import { shake, spring } from '@/shared/lib/motion'

/** Только цифры и не длиннее нужного: «12 34-56» → «123456» */
export const normalizeCode = (input: string, length = 6) => input.replace(/\D/g, '').slice(0, length)

interface OtpInputProps {
  value: string
  onChange: (code: string) => void
  /** Введены все цифры — можно сразу проверять */
  onComplete?: (code: string) => void
  length?: number
  label: string
  error?: string
  /** Номер попытки: ячейки вздрагивают при каждой ошибке */
  attempt?: number
  disabled?: boolean
  autoFocus?: boolean
}

/**
 * Код из письма: ячейки поверх одного настоящего поля. Поэтому работают вставка кода целиком,
 * автоподстановка кода на телефоне (autocomplete="one-time-code") и скринридеры.
 */
export function OtpInput({
  value,
  onChange,
  onComplete,
  length = 6,
  label,
  error,
  attempt = 0,
  disabled,
  autoFocus,
}: OtpInputProps) {
  const id = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const controls = useAnimationControls()

  // Фокус в поле при появлении (атрибут autoFocus линтер справедливо не любит — ставим сами, один раз)
  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt — повторная тряска при каждой ошибке
  useEffect(() => {
    if (error) controls.start(shake)
  }, [error, attempt, controls])

  const change = (raw: string) => {
    const code = normalizeCode(raw, length)
    onChange(code)
    if (code.length === length) onComplete?.(code)
  }

  return (
    <div className={cn('otp', error && 'otp--error')}>
      <label className="caps" htmlFor={id}>
        {label}
      </label>
      <motion.div className="otp__box" animate={controls}>
        <input
          ref={inputRef}
          id={id}
          className="otp__input"
          value={value}
          onChange={(e) => change(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {Array.from({ length }, (_, i) => {
          const char = value[i]
          return (
            <span
              // biome-ignore lint/suspicious/noArrayIndexKey: ячейки кода — позиции, а не данные
              key={i}
              className="otp__cell"
              data-active={i === Math.min(value.length, length - 1) || undefined}
              data-filled={char ? true : undefined}
              aria-hidden="true"
            >
              <AnimatePresence mode="popLayout" initial={false}>
                {char && (
                  <motion.span
                    key={char}
                    initial={{ scale: 0.4, opacity: 0, y: 6 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={spring.snappy}
                  >
                    {char}
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
          )
        })}
      </motion.div>
      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            id={`${id}-error`}
            className="field__msg field__msg--error"
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
