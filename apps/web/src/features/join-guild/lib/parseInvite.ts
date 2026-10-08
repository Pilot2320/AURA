/** Код приглашения из того, что вставил пользователь: ссылка вида …/invite/CODE или просто CODE */
export function parseInvite(input: string): string | null {
  const v = input.trim()
  if (!v) return null
  const fromUrl = /\/invite\/([\w-]+)/i.exec(v)?.[1]
  const code = fromUrl ?? v
  return /^[\w-]{3,32}$/.test(code) ? code : null
}
