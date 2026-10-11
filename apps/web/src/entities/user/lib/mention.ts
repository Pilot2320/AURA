/**
 * Упоминание @ника. Ник — буквы любого алфавита, цифры, «_», «-» и «.» (см. validateNickname); точка только
 * внутри ника, чтобы «пиши @qa.bot.» не захватило точку в конце предложения.
 */
const NICK = String.raw`[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)*`
/** Перед «@» — не буква и не цифра: «mail@clan.gg» не упоминание */
const BEFORE = String.raw`(?<![\p{L}\p{N}_.])`

/** Для разбиения текста на части с подсветкой: split оставляет упоминания отдельными кусками */
export const MENTION_SPLIT = new RegExp(`${BEFORE}(@${NICK})`, 'u')

/** Ники, упомянутые в тексте (без «@») */
export const mentionedNicks = (text: string) =>
  [...text.matchAll(new RegExp(`${BEFORE}@(${NICK})`, 'gu'))].map((m) => m[1] ?? '')

/** Упомянут ли игрок (регистр не важен, как в поиске упоминаний на сервере) */
export const mentionsNick = (text: string, nickname: string) =>
  mentionedNicks(text).some((n) => n.toLowerCase() === nickname.toLowerCase())

/** Упоминание, которое набирают прямо перед курсором: «привет @са|» → { query: 'са', start: 7 } */
export function mentionAt(text: string, caret: number): { query: string; start: number } | undefined {
  const m = /(?:^|\s)@([\p{L}\p{N}_.-]*)$/u.exec(text.slice(0, caret))
  if (!m) return undefined
  const query = m[1] ?? ''
  return { query, start: caret - query.length - 1 }
}
