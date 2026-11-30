import type { ShopItem } from '@aura/contracts'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { domAnimation, LazyMotion } from 'motion/react'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CaseEditor } from '../../src/pages/shop-admin/ui/ShopAdminPage'
import { applyTheme, type ThemeId, themes } from '../../src/shared/themes/aura/engine.js'
import { Button } from '../../src/shared/ui'
import { ProfileArt } from '../../src/shared/ui/aura-profile/ProfileArt'
import '../../src/shared/themes/aura/themes.css'
import '../../src/shared/themes/winter/winter-theme.css'
import '../../src/app/styles/index.css'

const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
function DesignFixture() {
  const [theme, setTheme] = useState<ThemeId | null>(null),
    [saved, setSaved] = useState('')
  useEffect(() => {
    const handle = applyTheme(theme)
    return () => handle?.dispose()
  }, [theme])
  const items: ShopItem[] = ['kitten', 'puppy'].map((p) => ({
    id: `pet-${p}-blue`,
    name: p,
    price: 100,
    enabled: true,
    revision: 1,
    updated_at: '',
    category: 'pet',
    rarity: 'blue',
    definition: { renderer_key: `pet-${p}-blue`, species: p },
  }))
  if (location.search.includes('case-editor'))
    return (
      <main style={{ height: '100dvh', overflow: 'auto', padding: 16 }}>
        <CaseEditor
          item={{
            id: 'example',
            name: 'Тестовый кейс',
            price: 50,
            enabled: false,
            revision: 2,
            updated_at: '',
            pool: [
              { item_id: 'pet-kitten-blue', weight: 1 },
              { item_id: 'pet-puppy-blue', weight: 3 },
            ],
            odds: {
              denominator: 4,
              entries: [
                { item_id: 'pet-kitten-blue', weight: 1 },
                { item_id: 'pet-puppy-blue', weight: 3 },
              ],
            },
          }}
          items={items}
          busy={false}
          save={(_, input) => setSaved(JSON.stringify(input))}
        />
        <output data-saved>{saved}</output>
      </main>
    )
  return (
    <main style={{ height: '100dvh', overflow: 'auto', padding: 24 }}>
      <label>
        Тема проверки
        <select
          aria-label="Тема проверки"
          value={theme ?? ''}
          onChange={(e) => setTheme((e.target.value || null) as ThemeId | null)}
        >
          <option value="">Базовая</option>
          {themes.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <Button onClick={() => setTheme(null)}>Снять тему</Button>
      <div data-narrow-frame style={{ width: 112 }}>
        <ProfileArt
          frame={{ rendererKey: 'frame-aura-default-mythic-v1', rarity: 'red' }}
          initials="QA"
          label="Узкая карточка"
          size={160}
        />
      </div>
      {[24, 32, 48, 64, 128].map((size) => (
        <div key={size} className="surface-soft" style={{ padding: 40, margin: 20 }}>
          <span
            className="avatar avatar--ring-speaking"
            data-face-size={size}
            style={{ width: size, height: size, fontSize: size * 0.36 }}
          >
            <ProfileArt
              frame={{ rendererKey: 'frame-aura-default-mythic-v1', rarity: 'red' }}
              fallbackUrl="/assets/aura/v1/packs/default/rare/kitten/portrait.png"
              initials="QA"
              label={`Фото ${size}`}
              size={(size * 256) / 162}
            />
            <i className="avatar__presence" />
          </span>
        </div>
      ))}
    </main>
  )
}
const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <QueryClientProvider client={client}>
        <LazyMotion features={domAnimation}>
          <DesignFixture />
        </LazyMotion>
      </QueryClientProvider>
    </StrictMode>,
  )
