import { describe, expect, it } from 'vitest'
import { typingLabel } from './typing'

describe('typingLabel', () => {
  it('ничего не показывает, если никто не печатает', () => {
    expect(typingLabel([])).toBeNull()
  })
  it('склоняет по числу людей', () => {
    expect(typingLabel(['lizzy'])).toBe('lizzy печатает…')
    expect(typingLabel(['lizzy', 'kirito'])).toBe('lizzy и kirito печатают…')
    expect(typingLabel(['lizzy', 'kirito', 'iris'])).toBe('Несколько человек печатают…')
  })
})
