import { randomBytes } from 'node:crypto'
import { type APIRequestContext, expect, type Page } from '@playwright/test'

// Accounts and mail belong only to the isolated aura-qa stack. No production credentials.
export function identity() {
  const suffix = randomBytes(6).toString('hex')
  return { nickname: `qa_${suffix}`, email: `qa_${suffix}@aura.test`, password: 'Aura-QA-2026!' }
}

export async function mailCode(request: APIRequestContext, email: string) {
  let code: string | undefined
  await expect(async () => {
    const response = await request.get('http://127.0.0.1:18025/api/v1/messages')
    expect(response.ok()).toBeTruthy()
    const { messages } = await response.json()
    const mail = messages.find((message: { To: { Address: string }[] }) =>
      message.To.some((recipient) => recipient.Address === email),
    )
    expect(mail, `Mailpit must receive the code for ${email}`).toBeTruthy()
    const detail = await request.get(`http://127.0.0.1:18025/api/v1/message/${mail.ID}`)
    const body = await detail.json()
    code = String(body.Text).match(/\b\d{6}\b/)?.[0]
    expect(code).toBeTruthy()
  }).toPass({ timeout: 20_000 })
  return code as string
}

export async function apiBot(request: APIRequestContext) {
  const account = identity()
  const response = await request.post('/api/auth/register', { data: account })
  expect(response.status(), await response.text()).toBe(202)
  const { challengeId } = await response.json()
  const code = await mailCode(request, account.email)
  const verified = await request.post('/api/auth/email/verify', { data: { challengeId, code } })
  expect(verified.ok(), await verified.text()).toBeTruthy()
  const { accessToken, user } = await verified.json()
  return { ...account, user, headers: { Authorization: `Bearer ${accessToken}` } }
}

export async function registerInBrowser(page: Page) {
  const account = identity()
  await page.goto('/register', { waitUntil: 'domcontentloaded' })
  await page.getByLabel('Ник', { exact: true }).fill(account.nickname)
  await page.getByLabel('Почта', { exact: true }).fill(account.email)
  await page.getByLabel('Пароль', { exact: true }).fill(account.password)
  await page.getByRole('button', { name: 'Создать аккаунт', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Подтвердите почту' })).toBeVisible()
  await page.getByLabel('Код из письма', { exact: true }).fill(await mailCode(page.request, account.email))
  await expect(page).toHaveURL(/\/home(?:\?|$)/)
  return account
}

export async function assertFits(page: Page, selector: string) {
  const box = await page.locator(selector).boundingBox()
  expect(box, selector).toBeTruthy()
  const viewport = page.viewportSize()
  expect(viewport).toBeTruthy()
  expect(box?.x, selector).toBeGreaterThanOrEqual(-1)
  expect((box?.x ?? 0) + (box?.width ?? 0), selector).toBeLessThanOrEqual((viewport?.width ?? 0) + 1)
}
