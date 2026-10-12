import { describe, expect, it } from 'vitest'
import { type PaletteItem, rank, score } from './rank'

const item = (title: string, group: PaletteItem['group'] = 'Каналы', keywords?: string): PaletteItem => ({
  id: title,
  group,
  title,
  keywords,
  run: () => undefined,
})

describe('палитра: ранжирование', () => {
  it('начало названия лучше слова, слово лучше вхождения', () => {
    expect(score(item('поиск-тиммейтов'), 'поиск')).toBe(4)
    expect(score(item('поиск-тиммейтов'), 'тим')).toBe(3)
    expect(score(item('поиск-тиммейтов'), 'мейт')).toBe(2)
    expect(score(item('Тёмная тема', 'Команды', 'dark'), 'dark')).toBe(1)
    expect(score(item('общий'), 'ранкед')).toBe(0)
  })
  it('# и @ в запросе не мешают, ё = е', () => {
    expect(score(item('общий'), '#об')).toBe(4)
    expect(score(item('Тёмная тема'), 'темная')).toBe(4)
  })
  it('группы по порядку, внутри — лучшие первыми', () => {
    const list = rank(
      [item('qa', 'Люди'), item('ранкед'), item('qa-ранкед'), item('QA Squad', 'Кланы')],
      'ран',
    )
    expect(list.map((i) => i.title)).toEqual(['ранкед', 'qa-ранкед'])
    expect(rank([item('qa', 'Люди'), item('QA Squad', 'Кланы')], 'qa').map((i) => i.group)).toEqual([
      'Кланы',
      'Люди',
    ])
  })
})
