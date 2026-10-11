/** Правила названия и тега клана — общие для создания и настроек (те же проверяет core) */
export function validateGuildName(name: string): string | undefined {
  const v = name.trim()
  if (!v) return 'Придумайте название'
  if (v.length < 3 || v.length > 32) return 'От 3 до 32 символов'
}

export function validateTag(tag: string): string | undefined {
  if (!tag) return 'Нужен тег'
  if (tag.length < 2 || tag.length > 4) return 'От 2 до 4 символов'
  if (!/^[\p{L}\p{N}]+$/u.test(tag)) return 'Только буквы и цифры'
}
