import { describe, expect, it } from 'vitest'
import { parseReply, plainText, withReply } from './reply'

describe('ответ маркером в тексте', () => {
  const id = '1c540cca-5d0b-445c-918b-d92810b63bc5'

  it('кладёт ссылку первой строкой и достаёт обратно', () => {
    expect(parseReply(withReply(id, 'го на ранкед'))).toEqual({ replyToId: id, body: 'го на ранкед' })
  })

  it('обычный текст без маркера не трогает', () => {
    expect(parseReply('↪ не маркер')).toEqual({ body: '↪ не маркер' })
    expect(plainText('привет')).toBe('привет')
  })

  it('многострочный ответ сохраняет переносы', () => {
    expect(plainText(withReply(id, 'раз\nдва'))).toBe('раз\nдва')
  })
})
