import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { cn } from '@/shared/lib'

type CheckboxProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'children'> & { children: ReactNode }

/** Чекбокс с ромбом-отметкой. Внутри — настоящий input: клавиатура и скринридеры работают как обычно */
export function Checkbox({ children, className, ...rest }: CheckboxProps) {
  return (
    <label className={cn('check', className)}>
      <input type="checkbox" className="sr-only" {...rest} />
      <span className="check__box" aria-hidden="true">
        <i />
      </span>
      <span className="check__label">{children}</span>
    </label>
  )
}
