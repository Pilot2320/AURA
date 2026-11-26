import { expect, test } from '@playwright/test'

const fixture = '/tests/mobile/fixture.html'

for (const [width, height] of [
  [320, 568],
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
  [844, 390],
  [932, 430],
] as const) {
  test(`чат и голосовые кнопки помещаются на экране ${width}×${height}`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await page.goto(`${fixture}?hud`)
    await expect(page.getByRole('textbox', { name: 'Сообщение' })).toBeVisible()
    await page.getByRole('textbox', { name: 'Сообщение' }).fill('Текст на несколько строк\n'.repeat(10))
    const metrics = await page.evaluate(() => {
      const elements = document.querySelectorAll('.composer, .composer__field, .msg, .voice-controls')
      return [...elements].map((el) => {
        const rect = el.getBoundingClientRect()
        return { left: rect.left, right: rect.right, width: el.clientWidth, content: el.scrollWidth }
      })
    })
    for (const rect of metrics) {
      expect(rect.left).toBeGreaterThanOrEqual(0)
      expect(rect.right).toBeLessThanOrEqual(width + 1)
      expect(rect.content).toBeLessThanOrEqual(rect.width + 1)
    }
    const send = await page.getByRole('button', { name: 'Отправить', exact: true }).boundingBox()
    expect(send).not.toBeNull()
    expect((send?.y ?? 0) + (send?.height ?? 0)).toBeLessThan(height)
    if (width === 390)
      await page.screenshot({ path: testInfo.outputPath('mobile-chat.png'), animations: 'disabled' })
  })
}

test('экранная клавиатура уменьшает чат, а один фокус не прячет навигацию', async ({ page }) => {
  await page.addInitScript(() => {
    const viewport = new EventTarget()
    Object.assign(viewport, { height: 800, width: 390, offsetTop: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto(fixture)
  const input = page.getByRole('textbox', { name: 'Сообщение' })
  await input.focus()
  await expect(page.getByRole('navigation')).toBeVisible()
  await page.evaluate(() => {
    Object.assign(window.visualViewport as object, { height: 360, offsetTop: 24 })
    window.visualViewport?.dispatchEvent(new Event('resize'))
  })
  await expect(page.locator('html')).toHaveAttribute('data-keyboard-open', 'true')
  await expect(page.getByRole('navigation')).toBeHidden()
  await input.fill('Первая строка\n'.repeat(20))
  const rect = await page.locator('.composer').boundingBox()
  expect((rect?.y ?? 0) + (rect?.height ?? 0)).toBeLessThanOrEqual(384)
  await page.evaluate(() => {
    Object.assign(window.visualViewport as object, { height: 800, offsetTop: 0 })
    window.visualViewport?.dispatchEvent(new Event('resize'))
  })
  await expect(page.getByRole('navigation')).toBeVisible()
})

test('ошибка сохранения сообщения сохраняет текст и вложение для повтора', async ({ page }) => {
  let uploads = 0
  let messages = 0
  await page.route('**/api/media/uploads', async (route) => {
    uploads++
    await route.fulfill({
      json: {
        kind: 'video',
        fileId: 'circle1',
        name: 'aura-circle-1.mp4',
        url: '/circle.mp4',
        sizeBytes: 4,
        contentType: 'video/mp4',
      },
    })
  })
  await page.route('**/api/channels/mobile/messages', async (route) => {
    messages++
    await route.fulfill(
      messages === 1
        ? { status: 503, json: { error: { code: 'service_unavailable', message: 'Сервис недоступен' } } }
        : {
            json: {
              id: 'saved',
              channelId: 'mobile',
              authorId: 'tester',
              text: 'Подпись',
              createdAt: new Date().toISOString(),
            },
          },
    )
  })
  await page.goto(fixture)
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'aura-circle-1.mp4', mimeType: 'video/mp4', buffer: Buffer.from('test') })
  await page.getByRole('textbox', { name: 'Сообщение' }).fill('Подпись')
  await page.getByRole('button', { name: 'Отправить', exact: true }).click()
  await expect(page.getByText('Сообщение не отправилось')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Сообщение' })).toHaveValue('Подпись')
  await page.getByRole('button', { name: 'Отправить', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Сообщение' })).toHaveValue('')
  expect(uploads).toBe(1)
  expect(messages).toBe(2)
})

test('можно набирать следующий текст, пока предыдущее сообщение отправляется', async ({ page }) => {
  let release: () => void = () => undefined
  const response = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/api/channels/mobile/messages', async (route) => {
    await response
    await route.fulfill({
      json: {
        id: 'saved',
        channelId: 'mobile',
        authorId: 'tester',
        text: 'Первое',
        createdAt: new Date().toISOString(),
      },
    })
  })
  await page.goto(fixture)
  const field = page.getByRole('textbox', { name: 'Сообщение' })
  await field.fill('Первое')
  await page.getByRole('button', { name: 'Отправить', exact: true }).click()
  await expect(page.locator('.composer')).toHaveAttribute('aria-busy', 'true')
  await field.fill('Следующее сообщение')
  release()
  await expect(page.locator('.composer')).toHaveAttribute('aria-busy', 'false')
  await expect(field).toHaveValue('Следующее сообщение')
})

test('настройки остаются над клавиатурой и прокручиваются до кнопки сохранения', async ({ page }) => {
  await page.addInitScript(() => {
    const viewport = new EventTarget()
    Object.assign(viewport, { height: 800, width: 390, offsetTop: 0, scale: 1 })
    Object.defineProperty(window, 'visualViewport', { value: viewport, configurable: true })
  })
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto(`${fixture}?settings`)
  const bio = page.getByRole('textbox', { name: 'Подпись профиля' })
  await bio.fill('Подпись остаётся в фокусе при обновлении настроек')
  await expect(bio).toBeFocused()
  await page.evaluate(() => {
    Object.assign(window.visualViewport as object, { height: 350, offsetTop: 20 })
    window.visualViewport?.dispatchEvent(new Event('resize'))
  })
  await expect(page.locator('html')).toHaveAttribute('data-keyboard-open', 'true')
  const save = page.getByRole('button', { name: 'Сохранить пример' })
  await save.scrollIntoViewIfNeeded()
  const box = await save.boundingBox()
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(371)
  await expect(page.getByRole('button', { name: 'Закрыть настройки' }).last()).toBeVisible()
})

test('кружок содержит декодируемые кадры и отправляется один раз', async ({ page, browserName }) => {
  test.skip(
    browserName !== 'chromium',
    'Виртуальная камера доступна в Chromium; реальный iPhone проверяется отдельно.',
  )
  await page.goto(`${fixture}?recorder`)
  const send = page.getByRole('button', { name: 'Отправить запись' })
  await expect(send).toBeEnabled()
  await expect(page.locator('.noterec__preview')).toHaveCSS('scale', '-1 1')
  await expect(page.locator('.noterec__status')).toContainText('0:02')
  await send.evaluate((button: HTMLButtonElement) => {
    button.click()
    button.click()
  })
  const video = page.locator('.cnote__video')
  await expect(video).toBeVisible()
  await expect(video).toHaveCSS('scale', 'none')
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.videoWidth)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Смотреть кружок' }).click()
  const image = await video.evaluate(async (el: HTMLVideoElement) => {
    await el.play()
    await new Promise((resolve) => el.requestVideoFrameCallback(resolve))
    const canvas = document.createElement('canvas')
    canvas.width = 32
    canvas.height = 32
    const ctx = canvas.getContext('2d')
    ctx?.drawImage(el, 0, 0, 32, 32)
    return [...(ctx?.getImageData(0, 0, 32, 32).data ?? [])].some(
      (value, index) => index % 4 !== 3 && value > 30,
    )
  })
  expect(image).toBe(true)
  const size = await page.evaluate(() => window.__recordedFile?.size ?? 0)
  expect(size).toBeGreaterThan(1000)
  expect(await page.evaluate(() => window.__recordingSends)).toBe(1)
})

test('отмена кружка останавливает камеру и не отправляет файл', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Виртуальная камера доступна в Chromium.')
  await page.addInitScript(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    const tracks: MediaStreamTrack[] = []
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints)
      tracks.push(...stream.getTracks())
      Object.assign(window, { __testTracks: tracks })
      return stream
    }
  })
  await page.goto(`${fixture}?recorder`)
  await expect(page.locator('.noterec__status')).toContainText('0:02')
  await page.getByRole('button', { name: 'Отменить запись' }).click()
  await expect(page.getByText('Запись отменена')).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const tracks = (window as unknown as { __testTracks: MediaStreamTrack[] }).__testTracks
        return tracks.length > 0 && tracks.every((track) => track.readyState === 'ended')
      }),
    )
    .toBe(true)
  expect(await page.evaluate(() => window.__recordedFile)).toBeUndefined()
})
