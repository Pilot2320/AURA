import { passwordStrength, strengthLabels } from '../lib/validation'

/** Индикатор надёжности пароля: четыре ромба заполняются по мере усиления */
export function PasswordStrength({ password }: { password: string }) {
  const score = passwordStrength(password)
  return (
    <span className="strength" data-score={score}>
      <span className="strength__bar" aria-hidden="true">
        {[1, 2, 3, 4].map((n) => (
          <i key={n} data-on={n <= score || undefined} />
        ))}
      </span>
      <span>Пароль: {strengthLabels[score] || 'слабый'}</span>
    </span>
  )
}
