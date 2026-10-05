export const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms))

/** Имитирует ответ сервера с задержкой — для мок-режима. */
export async function mockResponse<T>(data: T, ms = 150): Promise<T> {
  await delay(ms)
  return data
}
