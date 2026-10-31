import { expect, type Page, test } from '@playwright/test'
import { apiBot, assertFits } from './bots'
import { fundQaWallet } from './economyFixtures'

interface AudioProbe {
  supported: boolean
  starts: number
  stops: number
  contexts: number
}
type ProbeWindow = Window & { __petAudio: AudioProbe }
async function ownedPet(page: Page) {
  await page.addInitScript(() => {
    const probe = { starts: 0, stops: 0, contexts: 0, supported: typeof AudioContext !== 'undefined' }
    ;(window as unknown as ProbeWindow).__petAudio = probe
    const Base = window.AudioContext
    if (!probe.supported) return
    window.AudioContext = class extends Base {
      constructor() {
        super()
        probe.contexts++
      }
      createBufferSource() {
        const source = super.createBufferSource()
        const start = source.start.bind(source),
          stop = source.stop.bind(source)
        source.start = (...args) => {
          probe.starts++
          return start(...args)
        }
        source.stop = (...args) => {
          probe.stops++
          return stop(...args)
        }
        return source
      }
    }
  })
  const account = await apiBot(page.request)
  await page.request.get('/api/economy/wallet', { headers: account.headers })
  fundQaWallet(account.user)
  const catalog = await page.request.get('/api/shop', { headers: account.headers }).then((r) => r.json())
  const item = catalog.items.find((i: { id: string }) => i.id === 'pet-kitten-blue')
  const bought = await page.request.post(`/api/shop/items/${item.id}/buy`, {
    headers: { ...account.headers, 'Idempotency-Key': crypto.randomUUID() },
    data: { revision: item.revision },
  })
  expect(bought.ok()).toBeTruthy()
  const { inventoryId } = await bought.json()
  const equipped = await page.request.put('/api/shop/equipment/pet', {
    headers: { ...account.headers, 'Idempotency-Key': crypto.randomUUID() },
    data: { inventoryId },
  })
  expect(equipped.ok()).toBeTruthy()
  await page.goto('/home', { waitUntil: 'domcontentloaded' })
  await expect(page.locator('[data-pet-companion]')).toBeVisible()
  return { ...account, inventoryId }
}
async function assertFreePet(page: Page) {
  await expect(async () => {
    await assertFits(page, '[data-pet-companion]')
    const overlaps = await page.locator('[data-pet-companion]').evaluate((pet) => {
      const box = pet.getBoundingClientRect()
      return Array.from(
        document.querySelectorAll<HTMLElement>(
          'button,a,input,textarea,select,[role="button"],[role="combobox"],video,.composer,.mtabs',
        ),
      )
        .filter((el) => !el.closest('[data-pet-companion]'))
        .filter((el) => {
          const rect = el.getBoundingClientRect(),
            style = getComputedStyle(el)
          return (
            rect.width &&
            rect.height &&
            style.visibility !== 'hidden' &&
            style.opacity !== '0' &&
            box.left < rect.right &&
            box.right > rect.left &&
            box.top < rect.bottom &&
            box.bottom > rect.top
          )
        })
        .map((el) => el.getAttribute('aria-label') ?? el.className)
    })
    expect(overlaps).toEqual([])
  }).toPass({ timeout: 5000 })
}

test('floating pet supports gestures, collapse, drag and safe mobile placement without server writes', async ({
  page,
}, info) => {
  const a = await ownedPet(page)
  await expect(page.locator('.pet-companion__tools')).not.toBeVisible()
  const writes: string[] = []
  page.on('request', (r) => {
    if (['POST', 'PUT', 'PATCH'].includes(r.method()) && /\/api\/(shop|economy)\//.test(r.url()))
      writes.push(r.url())
  })
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 1440 ? 1000 : 844 })
    await assertFreePet(page)
  }
  const animal = page.locator('.pet-companion__animal')
  await animal.click()
  await expect(animal).toHaveAttribute('data-mood', 'pet')
  await expect(animal).toHaveAttribute('data-mood', 'idle')
  await animal.dblclick({ delay: 60 })
  const supported = await page.evaluate(() => (window as unknown as ProbeWindow).__petAudio.supported)
  if (supported) {
    await expect(animal).toHaveAttribute('data-mood', 'voice')
    await expect.poll(() => page.evaluate(() => (window as unknown as ProbeWindow).__petAudio.starts)).toBe(1)
  } else {
    await expect(page.getByText('В этом браузере звук питомца недоступен.', { exact: true })).toBeVisible()
  }
  await expect(animal).toHaveAttribute('data-mood', 'idle')
  expect(await page.evaluate(() => (window as unknown as ProbeWindow).__petAudio.starts)).toBe(
    supported ? 1 : 0,
  )
  const box = await animal.boundingBox()
  if (!box) throw new Error('Pet disappeared')
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(20, 20, { steps: 8 })
  await page.mouse.up()
  await assertFreePet(page)
  await expect(animal).toHaveAttribute('data-mood', 'idle')
  await page.getByRole('button', { name: 'Управление питомцем', exact: true }).click()
  await page.getByRole('button', { name: 'Свернуть питомца', exact: true }).click()
  await expect(page.locator('[data-pet-companion]')).toHaveAttribute('data-collapsed', 'true')
  await expect(page.locator('[data-pet-companion] [data-animate]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Развернуть питомца', exact: true }).click()
  await expect(page.locator('[data-pet-companion]')).toHaveAttribute('data-collapsed', 'false')
  await page.setViewportSize({ width: 390, height: 844 })
  await assertFreePet(page)
  await page.screenshot({ path: `tests/system/.state/pet-floating-${info.project.name}.png` })
  expect(writes).toEqual([])
  const inventory = await page.request
    .get('/api/shop/inventory', { headers: a.headers })
    .then((r) => r.json())
  expect(inventory.items).toHaveLength(1)
  expect(inventory.equipped[0].inventoryId).toBe(a.inventoryId)
})

test('pet pauses for overlays, keyboard and reduced motion; visibility never unequips it', async ({
  page,
  request,
}, info) => {
  const a = await ownedPet(page)
  const b = await apiBot(request)
  const friendship = await page.request.post('/api/users/me/relationships', {
    headers: a.headers,
    data: { nickname: b.nickname },
  })
  expect(friendship.ok()).toBeTruthy()
  await request.put(`/api/users/me/relationships/${a.user.id}`, { headers: b.headers })
  await page.goto(`/home/dm/${b.user.id}`, { waitUntil: 'domcontentloaded' })
  await assertFreePet(page)
  const field = page.getByRole('textbox', { name: 'Сообщение', exact: true })
  await field.fill('Питомец не мешает набору')
  await page.evaluate(() => {
    document.documentElement.dataset.keyboardOpen = 'true'
  })
  await expect(page.locator('[data-pet-companion]')).toHaveCount(0)
  await expect(field).toHaveValue('Питомец не мешает набору')
  await page.evaluate(() => {
    document.documentElement.dataset.keyboardOpen = 'false'
  })
  await expect(page.locator('[data-pet-companion]')).toBeVisible()
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await expect(page.locator('[data-pet-companion]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Профиль и настройки', exact: true }).click()
  await expect(page.locator('[data-pet-companion]')).toBeVisible()
  await page.getByRole('button', { name: 'Управление питомцем', exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(page.locator('[data-pet-companion]')).toHaveCount(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.pet-playground .pet-art')).not.toHaveAttribute('data-animate')
  expect(
    await page.locator('.pet-playground .pet-art__body').evaluate((el) => getComputedStyle(el).animationName),
  ).toBe('none')
  await page.screenshot({ path: `tests/system/.state/pet-dialog-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Закрыть', exact: true }).click()
  await expect(page.locator('[data-pet-companion]')).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('[data-pet-companion]')).toHaveCount(0)
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.locator('[data-pet-companion]')).toBeVisible()
  await page.goto('/shop?tab=inventory', { waitUntil: 'domcontentloaded' })
  const preference = page.getByRole('switch', { name: 'Показывать питомцев у меня', exact: true })
  await preference.click()
  await expect(preference).toHaveAttribute('aria-checked', 'false')
  await expect(page.locator('[data-pet-companion]')).toHaveCount(0)
  const appearance = await page.request
    .get(`/api/users/${a.user.id}/appearance`, { headers: a.headers })
    .then((r) => r.json())
  expect(appearance.equipped[0].inventoryId).toBe(a.inventoryId)
  await preference.click()
  await expect(page.locator('[data-pet-companion]')).toBeVisible()
  await page.goto(`/u/${a.user.id}`, { waitUntil: 'domcontentloaded' })
  const preview = page.getByRole('button', { name: /Посмотреть питомца:/ })
  await expect(preview).toBeVisible()
  const art = preview.locator('.item-art')
  const box = await art.boundingBox()
  expect(box?.width).toBe(64)
  expect(box?.height).toBe(64)
  const animalBox = await art.locator('svg').boundingBox()
  expect(animalBox?.x ?? -1).toBeGreaterThanOrEqual(box?.x ?? 0)
  expect((animalBox?.x ?? 0) + (animalBox?.width ?? 0)).toBeLessThanOrEqual((box?.x ?? 0) + 64)
  await preview.click()
  await expect(page.locator('.pet-playground')).toBeVisible()
})

test.describe('desktop ambient pet reactions', () => {
  test.use({ isMobile: false, hasTouch: false, viewport: { width: 1280, height: 900 } })
  test('pet reacts to pointer and scrolling; only plus opens management and reduced motion stops reactions', async ({
    page,
  }, info) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await ownedPet(page)
    await page.goto('/shop', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.shop-card').first()).toBeVisible()
    const animal = page.locator('.pet-companion__animal')
    await expect(animal).toBeVisible()
    const attention = page.locator('.pet-companion__attention')
    const plus = page.getByRole('button', { name: 'Управление питомцем', exact: true })
    const starts = await page.evaluate(() => (window as unknown as ProbeWindow).__petAudio.starts)
    const scroll = (delta: number) => page.mouse.wheel(0, delta)
    await page.mouse.move(4, 4)
    await expect(attention).toHaveAttribute('data-looking', 'true')
    await page.locator('.shop-main').hover({ position: { x: 20, y: 20 } })
    await scroll(100)
    await expect(attention).toHaveAttribute('data-scroll-direction', 'down')
    await expect(attention).not.toHaveAttribute('data-scroll-direction')
    await scroll(-100)
    await expect(attention).toHaveAttribute('data-scroll-direction', 'up')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await animal.hover()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await animal.click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Свернуть питомца', exact: true })).toHaveCount(0)
    await page.keyboard.press('Tab')
    await animal.focus()
    await page.keyboard.press('Tab')
    await expect(plus).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Свернуть питомца', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(plus).toBeFocused()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await expect(attention).not.toHaveAttribute('data-looking')
    await page.mouse.move(10, 20)
    await scroll(100)
    await expect(attention).not.toHaveAttribute('data-scroll-direction')
    expect(await page.evaluate(() => (window as unknown as ProbeWindow).__petAudio.starts)).toBe(starts)
    await animal.blur()
    await plus.blur()
    await page.mouse.move(0, 0)
    await page.screenshot({ path: `tests/system/.state/pet-quiet-${info.project.name}.png` })
  })
})
